/** D1 implementation of the small, portable link storage interface. */
export class D1Store {
  constructor(db) {
    if (!db) throw new Error('MWO_DB binding is missing.');
    this.db = db;
  }

  async get(code) {
    return this.db.prepare('SELECT * FROM links WHERE code = ?').bind(code).first();
  }

  async findByMessage(chatId, messageId) {
    return this.db.prepare('SELECT * FROM links WHERE source_chat_id = ? AND message_id = ?')
      .bind(String(chatId), messageId).first();
  }

  async createLink(row) {
    const result = await this.db.prepare(`
      INSERT OR IGNORE INTO links
        (code, source_chat_id, message_id, title, created_by, created_at, hits)
      VALUES (?, ?, ?, ?, ?, ?, 0)
    `).bind(row.code, row.source_chat_id, row.message_id, row.title,
      row.created_by, row.created_at).run();
    return (result.meta?.changes ?? 0) > 0;
  }

  async remove(code) {
    const result = await this.db.prepare('DELETE FROM links WHERE code = ?').bind(code).run();
    return (result.meta?.changes ?? 0) > 0;
  }

  async incrementHits(code) {
    await this.db.prepare('UPDATE links SET hits = hits + 1 WHERE code = ?').bind(code).run();
  }

  async list(limit = 10) {
    const result = await this.db.prepare('SELECT * FROM links ORDER BY created_at DESC LIMIT ?')
      .bind(limit).all();
    return result.results || [];
  }

  async stats() {
    return this.db.prepare('SELECT COUNT(*) AS links, COALESCE(SUM(hits), 0) AS opens FROM links')
      .first();
  }
}
