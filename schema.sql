CREATE TABLE IF NOT EXISTS links (
    code TEXT PRIMARY KEY NOT NULL,
    source_chat_id TEXT NOT NULL,
    message_id INTEGER NOT NULL CHECK(message_id > 0),
    title TEXT NOT NULL DEFAULT '',
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    hits INTEGER NOT NULL DEFAULT 0 CHECK(hits >= 0),
    UNIQUE(source_chat_id, message_id)
);
CREATE INDEX IF NOT EXISTS idx_links_created ON links(created_at DESC);
