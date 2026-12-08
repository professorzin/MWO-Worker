import { handleRequest } from './app.js';
import { D1Store } from './storage/d1.js';

export default {
  async fetch(request, env) {
    if (!env.MWO_DB) return new Response('D1 storage is not configured.', { status: 503 });
    return handleRequest(request, env, new D1Store(env.MWO_DB));
  }
};
