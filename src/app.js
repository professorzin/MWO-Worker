import { botLink, processCallback, processUpdate } from './bot.js';
import { page } from './website.js';

const commonHeaders = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };

export async function handleRequest(request, env, store, fetchImpl = fetch) {
  const { pathname } = new URL(request.url);
  if (request.method === 'GET' && pathname === '/') {
    return new Response(page(env), {
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' }
    });
  }
  if (request.method === 'GET' && pathname === '/health') {
    return Response.json({ ok: true, service: 'mwo2bot' }, { headers: commonHeaders });
  }
  if (request.method === 'GET' && /^\/l\/[a-zA-Z0-9_-]{1,64}$/.test(pathname)) {
    const code = pathname.slice(3);
    const link = await store.get(code);
    if (!link) return new Response('Short link not found.', { status: 404, headers: commonHeaders });
    return Response.redirect(botLink(env, code), 302);
  }
  if (pathname === '/telegram' && request.method === 'POST') {
    if (!env.WEBHOOK_SECRET || !env.BOT_TOKEN || !env.OWNER_ID || !env.SOURCE_CHANNEL_ID) {
      console.error('Missing mandatory secrets or configuration.');
      return new Response('Not configured.', { status: 503 });
    }
    if (request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.WEBHOOK_SECRET) {
      return new Response('Forbidden.', { status: 403 });
    }
    let update;
    try { update = await request.json(); }
    catch { return new Response('Invalid JSON.', { status: 400 }); }
    try {
      if (update.callback_query) await processCallback(update, env, fetchImpl);
      else await processUpdate(update, env, store, fetchImpl);
      return new Response('OK', { headers: commonHeaders });
    } catch (error) {
      console.error('Telegram update failed:', error instanceof Error ? error.message : String(error));
      return new Response('Processing failed.', { status: 500, headers: commonHeaders });
    }
  }
  return new Response('Not found.', { status: 404, headers: commonHeaders });
}
