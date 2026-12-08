import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

/** Zero-dependency persistent adapter for a single Node.js server process. */
export class JsonStore {
  constructor(filename = './storage/links.json') {
    this.filename = resolve(filename);
    this.loaded = false;
    this.data = { version: 1, links: [] };
    this.pending = Promise.resolve();
  }

  async load() {
    if (this.loaded) return;
    try {
      const data = JSON.parse(await readFile(this.filename, 'utf8'));
      if (!Array.isArray(data.links)) throw new Error('Invalid storage data');
      this.data = data;
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }
    this.loaded = true;
  }

  async transact(mutator) {
    const task = this.pending.then(async () => {
      await this.load();
      const { result, changed } = mutator(this.data.links);
      if (changed) {
        await mkdir(dirname(this.filename), { recursive: true });
        const tmp = this.filename + '.tmp';
        await writeFile(tmp, JSON.stringify(this.data, null, 2), { mode: 0o600 });
        await rename(tmp, this.filename);
      }
      return result;
    });
    this.pending = task.then(() => {}, () => {});
    return task;
  }

  async get(code) {
    await this.pending; await this.load();
    return this.data.links.find((r) => r.code === code) || null;
  }

  async findByMessage(chatId, messageId) {
    await this.pending; await this.load();
    return this.data.links.find((r) => r.source_chat_id === String(chatId) && r.message_id === messageId) || null;
  }

  async createLink(row) {
    return this.transact((links) => {
      if (links.some((r) => r.code === row.code ||
          (r.source_chat_id === row.source_chat_id && r.message_id === row.message_id))) {
        return { result: false, changed: false };
      }
      links.push({ ...row, hits: 0 });
      return { result: true, changed: true };
    });
  }

  async remove(code) {
    return this.transact((links) => {
      const index = links.findIndex((r) => r.code === code);
      if (index === -1) return { result: false, changed: false };
      links.splice(index, 1);
      return { result: true, changed: true };
    });
  }

  async incrementHits(code) {
    await this.transact((links) => {
      const item = links.find((r) => r.code === code);
      if (!item) return { result: false, changed: false };
      item.hits += 1;
      return { result: true, changed: true };
    });
  }

  async list(limit = 10) {
    await this.pending; await this.load();
    return [...this.data.links].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
  }

  async stats() {
    await this.pending; await this.load();
    return {
      links: this.data.links.length,
      opens: this.data.links.reduce((sum, row) => sum + row.hits, 0)
    };
  }
}
