import { createServer } from 'node:http';
import { handleRequest } from './app.js';
import { JsonStore } from './storage/json.js';

const env = process.env;
const store = new JsonStore(env.DATA_FILE || './storage/links.json');
const port = Number(env.PORT || 3000);

const server = createServer(async (request, response) => {
  try {
    const parts = [];
    let size = 0;
    for await (const chunk of request) {
      size += chunk.length;
      if (size > 1024 * 1024) {
        response.writeHead(413); response.end('Request too large.'); return;
      }
      parts.push(chunk);
    }
    const original = new Request(`http://localhost:${port}${request.url}`, {
      method: request.method,
      headers: request.headers,
      ...(parts.length ? { body: Buffer.concat(parts) } : {})
    });
    const result = await handleRequest(original, env, store);
    response.writeHead(result.status, Object.fromEntries(result.headers));
    response.end(Buffer.from(await result.arrayBuffer()));
  } catch (error) {
    console.error(error);
    response.writeHead(500); response.end('Internal server error.');
  }
});

server.listen(port, () => console.log(`MWO2Bot Node.js server: http://localhost:${port}`));
