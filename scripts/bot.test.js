import test from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest } from '../src/app.js';
import { JsonStore } from '../src/storage/json.js';
import { parseCreateArgument } from '../src/bot.js';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const env = {
  BOT_TOKEN: 'fake-token', WEBHOOK_SECRET: 'test_secret', OWNER_ID: '111',
  SOURCE_CHANNEL_ID: '-1001234567890', BOT_USERNAME: 'MWO2BOT'
};

function makeUpdate(user, text, chatType = 'private') {
  return { update_id: 123, message: {
    message_id: 1, from: { id: user },
    chat: { id: user, type: chatType }, text
  } };
}

async function withStore(fn) {
  const dir = await mkdtemp(join(tmpdir(), 'mwo2bot-test-'));
  try { return await fn(new JsonStore(join(dir, 'links.json'))); }
  finally { await rm(dir, { recursive: true, force: true }); }
}

function makeTelegramMock() {
  const calls = [];
  const fetchMock = async (url, options) => {
    calls.push({ method: url.split('/').pop(), body: JSON.parse(options.body) });
    return Response.json({ ok: true, result: { message_id: 999 } });
  };
  return { calls, fetchMock };
}

async function webhook(store, update, fetchMock, secret = env.WEBHOOK_SECRET) {
  return handleRequest(new Request('https://example.workers.dev/telegram', {
    method: 'POST', headers: { 'X-Telegram-Bot-Api-Secret-Token': secret },
    body: JSON.stringify(update)
  }), env, store, fetchMock);
}

test('reject invalid Telegram webhook secret', async () => {
  await withStore(async (store) => {
    const { fetchMock, calls } = makeTelegramMock();
    const result = await webhook(store, makeUpdate(111, '/start'), fetchMock, 'wrong');
    assert.equal(result.status, 403);
    assert.equal(calls.length, 0);
  });
});

test('owner creates link, public user receives content, owner deletes link', async () => {
  await withStore(async (store) => {
    const { calls, fetchMock } = makeTelegramMock();
    assert.equal((await webhook(store, makeUpdate(111, '/create 456 Sample Movie'), fetchMock)).status, 200);
    const links = await store.list();
    assert.equal(links.length, 1);
    assert.equal(links[0].message_id, 456);
    const code = links[0].code;
    assert.match(calls.at(-1).body.text, new RegExp(`t.me/MWO2BOT\\?start=${code}`));
    await webhook(store, makeUpdate(111, '/create 456 Duplicate'), fetchMock);
    assert.equal((await store.list()).length, 1);
    await webhook(store, makeUpdate(222, `/start ${code}`), fetchMock);
    const copy = calls.find((c) => c.method === 'copyMessage');
    assert.deepEqual([copy.body.chat_id, copy.body.from_chat_id, copy.body.message_id], [222, '-1001234567890', 456]);
    assert.equal((await store.stats()).opens, 1);
    await webhook(store, makeUpdate(111, `/delete ${code}`), fetchMock);
    assert.equal((await store.stats()).links, 0);
    await webhook(store, makeUpdate(222, `/start ${code}`), fetchMock);
    assert.equal(calls.at(-1).method, 'sendMessage');
    assert.match(calls.at(-1).body.text, /not found/);
  });
});

test('non-owner cannot create; post URL must match source channel; only owner private', async () => {
  await withStore(async (store) => {
    const { fetchMock } = makeTelegramMock();
    await webhook(store, makeUpdate(222, '/create 789'), fetchMock);
    await webhook(store, makeUpdate(111, '/create 789', 'group'), fetchMock);
    assert.equal((await store.list()).length, 0);
    assert.match(parseCreateArgument('https://t.me/c/987654321/42', env.SOURCE_CHANNEL_ID).error, /another channel/);
    assert.deepEqual(parseCreateArgument('https://t.me/c/1234567890/42 A post', env.SOURCE_CHANNEL_ID),
      { messageId: 42, title: 'A post' });
  });
});

test('website and short redirect are served in same app', async () => {
  await withStore(async (store) => {
    const home = await handleRequest(new Request('https://example.workers.dev/'), env, store);
    assert.equal(home.status, 200);
    assert.match(await home.text(), /MovieWallahz Official/);
    const notFound = await handleRequest(new Request('https://example.workers.dev/l/badcode'), env, store);
    assert.equal(notFound.status, 404);
    await store.createLink({ code: 'ABC123', source_chat_id: env.SOURCE_CHANNEL_ID,
      message_id: 42, title: '', created_by: '111', created_at: new Date().toISOString() });
    const redirect = await handleRequest(new Request('https://example.workers.dev/l/ABC123'), env, store);
    assert.equal(redirect.status, 302);
    assert.equal(redirect.headers.get('location'), 'https://t.me/MWO2BOT?start=ABC123');
  });
});
