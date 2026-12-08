const CODE_ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export function newCode(length = 6) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return [...bytes].map((value) => CODE_ALPHABET[value % CODE_ALPHABET.length]).join('');
}

export function botLink(env, code) {
  const username = /^[a-zA-Z0-9_]{5,32}$/.test(env.BOT_USERNAME || '')
    ? env.BOT_USERNAME : 'MWO2BOT';
  return `https://t.me/${username}?start=${encodeURIComponent(code)}`;
}

export function parseCreateArgument(value, sourceChannelId) {
  const input = String(value || '').trim();
  const match = input.match(/^(https:\/\/t\.me\/c\/(\d+)\/(\d+)(?:\?[^\s]*)?|\d+)(?:\s+([^\n]+))?$/i);
  if (!match) return null;
  const channelNumber = match[2];
  if (channelNumber && `-100${channelNumber}` !== String(sourceChannelId)) {
    return { error: 'That post URL is from another channel. Use a post from the configured source channel.' };
  }
  const messageId = Number(channelNumber ? match[3] : match[1]);
  if (!Number.isSafeInteger(messageId) || messageId <= 0) return null;
  const title = String(match[4] || '').trim().slice(0, 80);
  return { messageId, title };
}

export async function telegram(env, method, body, fetchImpl = fetch) {
  const response = await fetchImpl(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok || !result.ok) throw new Error(`Telegram ${method} failed: ${result.description || response.status}`);
  return result.result;
}

export async function processUpdate(update, env, store, fetchImpl = fetch) {
  const msg = update?.message;
  if (!msg?.chat?.id || !msg?.from?.id || !msg.text) return;
  const chatId = msg.chat.id;
  const userId = String(msg.from.id);
  const isOwner = userId === String(env.OWNER_ID) && msg.chat.type === 'private';
  const text = msg.text.trim();
  const command = text.match(/^\/(start|help|id|create|list|delete|stats)(?:@\w+)?(?:\s+([\s\S]*))?$/i);
  if (!command) return;
  const action = command[1].toLowerCase();
  const arg = (command[2] || '').trim();
  const reply = (message, extra = {}) => telegram(env, 'sendMessage', {
    chat_id: chatId, text: message, disable_web_page_preview: true, ...extra
  }, fetchImpl);

  if (msg.chat.type !== 'private') return;

  if (action === 'start') {
    if (arg && /^[a-zA-Z0-9_-]{1,64}$/.test(arg)) {
      const link = await store.get(arg);
      if (!link) {
        await reply('❌ This link was not found or has been removed. Please request a new one.');
        return;
      }
      try {
        await telegram(env, 'copyMessage', {
          chat_id: chatId,
          from_chat_id: link.source_chat_id,
          message_id: link.message_id,
          protect_content: false
        }, fetchImpl);
      } catch (error) {
        console.error('copyMessage failed:', error instanceof Error ? error.message : String(error));
        await reply('⚠️ This post is currently unavailable. Please contact the channel owner.');
        return;
      }
      try {
        await store.incrementHits(link.code);
      } catch (error) {
        console.warn('Delivery succeeded but stats update failed:', error instanceof Error ? error.message : String(error));
      }
      return;
    }
    const channelButton = /^https:\/\/t\.me\/[a-zA-Z0-9_+/-]+$/.test(env.CHANNEL_JOIN_URL || '')
      ? [{ text: '📣 MovieWallahz Channel', url: env.CHANNEL_JOIN_URL }] : [];
    await reply('🎬 Welcome to MovieWallahz Official!\n\nSend or open a MovieWallahz link to receive its Telegram post.\nUse /help to learn more.', {
      reply_markup: { inline_keyboard: [
        [{ text: 'ℹ️ How it works', callback_data: 'help' }],
        ...(channelButton.length ? [channelButton] : [])
      ] }
    });
    return;
  }

  if (action === 'help') {
    await reply(`ℹ️ MovieWallahz Link Bot\n\n1. Open a link such as ${botLink(env, 'ABC123')}\n2. Tap Start in Telegram.\n3. Receive the linked channel post.\n\nIf a link is missing, ask the channel owner for an updated link.` +
      (isOwner ? '\n\n👑 Owner: /create <message_id> [title], /list, /stats, /delete <code>, /id' : ''));
    return;
  }

  if (action === 'id') {
    await reply(`🆔 Your Telegram user ID: ${userId}\nCurrent chat ID: ${chatId}`);
    return;
  }

  // Never allow sensitive commands in public/group chats.
  if (!isOwner) {
    await reply('🔒 This command is available only to the bot owner in a private chat.');
    return;
  }

  if (action === 'create') {
    if (!env.SOURCE_CHANNEL_ID) {
      await reply('⚠️ SOURCE_CHANNEL_ID is not configured.');
      return;
    }
    const parsed = parseCreateArgument(arg, env.SOURCE_CHANNEL_ID);
    if (!parsed || parsed.error) {
      await reply(parsed?.error || 'Usage:\n/create 123 Movie Title\nOR\n/create https://t.me/c/1234567890/123 Movie Title');
      return;
    }
    const existing = await store.findByMessage(env.SOURCE_CHANNEL_ID, parsed.messageId);
    if (existing) {
      await reply(`🔗 Link already exists${existing.title ? ` for ${existing.title}` : ''}:\n${botLink(env, existing.code)}`);
      return;
    }
    for (let i = 0; i < 10; i++) {
      const row = {
        code: newCode(), source_chat_id: String(env.SOURCE_CHANNEL_ID),
        message_id: parsed.messageId, title: parsed.title,
        created_by: userId, created_at: new Date().toISOString()
      };
      if (await store.createLink(row)) {
        await reply(`✅ Short link created${row.title ? ` for ${row.title}` : ''}!\n\n${botLink(env, row.code)}\n\nMessage ID: ${row.message_id}`);
        return;
      }
      const found = await store.findByMessage(env.SOURCE_CHANNEL_ID, parsed.messageId);
      if (found) {
        await reply(`🔗 Existing link:\n${botLink(env, found.code)}`);
        return;
      }
    }
    throw new Error('Unable to allocate unique link code.');
  }

  if (action === 'list') {
    const links = await store.list(10);
    await reply(links.length ? '🗂 Recent links:\n\n' + links.map((link) =>
      `• ${link.title || `Post ${link.message_id}`} (${link.hits} opens)\n${botLink(env, link.code)}`).join('\n\n') :
      'No links yet. Create the first with /create <message_id>.');
    return;
  }

  if (action === 'stats') {
    const { links, opens } = await store.stats();
    await reply(`📊 MovieWallahz link stats\n\n🔗 Active links: ${links}\n📨 Successful deliveries: ${opens}`);
    return;
  }

  if (action === 'delete') {
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(arg)) {
      await reply('Usage: /delete <short_code>\nExample: /delete Ab3xyz');
      return;
    }
    const removed = await store.remove(arg);
    await reply(removed ? `🗑 Deleted: ${arg}` : '❌ Link not found.');
  }
}

export async function processCallback(update, env, fetchImpl = fetch) {
  const callback = update?.callback_query;
  if (!callback?.id) return;
  await telegram(env, 'answerCallbackQuery', { callback_query_id: callback.id }, fetchImpl);
  if (callback.data === 'help' && callback.message?.chat?.id) {
    await telegram(env, 'sendMessage', {
      chat_id: callback.message.chat.id,
      text: '🔗 Open a MovieWallahz link, tap Start, and the bot will send the linked channel post right here.'
    }, fetchImpl);
  }
}
