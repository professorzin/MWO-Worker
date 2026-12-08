function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

export function page(env) {
  const name = escapeHtml(env.SITE_NAME || 'MovieWallahz Official');
  const username = /^[a-zA-Z0-9_]{5,32}$/.test(env.BOT_USERNAME || '')
    ? env.BOT_USERNAME : 'MWO2BOT';
  const botUrl = `https://t.me/${username}`;
  const joinUrl = /^https:\/\/t\.me\/[a-zA-Z0-9_+/-]+$/.test(env.CHANNEL_JOIN_URL || '')
    ? env.CHANNEL_JOIN_URL : null;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="theme-color" content="#090e20" />
<title>${name} · Telegram Link Bot</title>
<meta name="description" content="Open MovieWallahz links securely using the official Telegram bot." />
<style>
:root{color-scheme:dark;font-family:Inter,ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif}
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#090e20;color:#f3f5ff;
background-image:radial-gradient(ellipse 55% 60% at 80% 10%,#313b88aa,transparent),radial-gradient(ellipse 70% 80% at 5% 95%,#0d566955,transparent)}
a{color:inherit;text-decoration:none}.wrap{max-width:1070px;margin:auto;padding:28px 26px}
nav{display:flex;align-items:center;justify-content:space-between;gap:12px}
.brand{display:flex;align-items:center;gap:12px;font-weight:800;letter-spacing:.02em;font-size:18px}
.mark{display:grid;place-items:center;width:40px;height:40px;border-radius:13px;background:linear-gradient(135deg,#60d5ff,#6565fa);color:#071026}
.ghost{padding:11px 17px;border:1px solid #ffffff38;border-radius:999px;font-size:14px;color:#cdd5ef}
main{display:grid;grid-template-columns:1.1fr .9fr;gap:44px;align-items:center;padding:108px 0 118px}
.eyebrow{font-size:12px;letter-spacing:.2em;color:#72d9ef;text-transform:uppercase;font-weight:800}
h1{font-size:clamp(40px,6.5vw,76px);letter-spacing:-.055em;line-height:1.05;margin:20px 0 22px}
h1 span{color:#7ad3ff}p{color:#bdc7e4;font-size:17px;line-height:1.7;max-width:560px}
.actions{display:flex;gap:12px;flex-wrap:wrap;margin-top:34px}.primary{background:#80d8ff;color:#081126;font-weight:800;
padding:15px 24px;border-radius:12px;box-shadow:0 14px 40px #21ade544}.secondary{border:1px solid #ffffff3b;padding:15px 24px;border-radius:12px}
.panel{border:1px solid #ffffff20;background:linear-gradient(155deg,#1b2448de,#11182ce8);border-radius:25px;padding:27px;box-shadow:0 40px 90px #0005}
.pill{font-size:12px;color:#92a3c5;letter-spacing:.08em;text-transform:uppercase}.bubble{padding:16px 18px;margin:16px 0;border-radius:16px;background:#243257;color:#e3eeff}
.bubble.user{background:#285a6f;margin-left:45px}.bubble.bot{margin-right:40px}.small{color:#8394b6;font-size:13px}
footer{border-top:1px solid #ffffff1b;padding:28px 0;color:#91a2c3;display:flex;justify-content:space-between;gap:14px;font-size:13px}
@media(max-width:750px){main{grid-template-columns:1fr;padding:72px 0 80px;gap:38px}.wrap{padding:22px}h1{font-size:48px}.ghost{display:none}footer{display:block}}
</style></head>
<body><div class="wrap"><nav><div class="brand"><span class="mark">▶</span>${name}</div>
<a class="ghost" href="${botUrl}" rel="noopener noreferrer">@${username}</a></nav>
<main><section><div class="eyebrow">Official Telegram link gateway</div>
<h1>One link.<br><span>Instant access.</span></h1>
<p>Open a MovieWallahz link, tap <strong>Start</strong> in Telegram, and our bot will deliver the linked channel post right inside your chat.</p>
<div class="actions"><a class="primary" href="${botUrl}" rel="noopener noreferrer">Open Telegram Bot ↗</a>
${joinUrl ? `<a class="secondary" href="${escapeHtml(joinUrl)}" rel="noopener noreferrer">Join Channel</a>` : '<a class="secondary" href="#how">How it works</a>'}</div></section>
<section><div class="panel" id="how"><div class="pill">How the bot works</div>
<div class="bubble user">🔗 I opened a MovieWallahz short link</div>
<div class="bubble bot">👋 Welcome! Tap Start to receive the linked post.</div>
<div class="bubble bot">📦 Your requested content appears here in Telegram.</div>
<div class="small">Powered by Telegram · Delivered via Cloudflare Workers</div></div></section></main>
<footer><span>© ${new Date().getUTCFullYear()} ${name}</span><span>Only access content you have permission to share or receive.</span></footer>
</div></body></html>`;
}
