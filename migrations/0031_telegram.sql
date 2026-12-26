-- Telegram: destinos do bot oficial por comunidade e registro mínimo de envios.
-- Sem token, sem texto do anúncio e sem dados de membros; apenas identificadores de chat e estado do envio.
CREATE TABLE telegram_chats (
 chat_id TEXT PRIMARY KEY, title TEXT NOT NULL DEFAULT '', type TEXT NOT NULL DEFAULT '',
 bot_status TEXT NOT NULL DEFAULT '', community_slug TEXT,
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
 seen_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE telegram_sends (
 day TEXT NOT NULL, product_hash TEXT NOT NULL, chat_id TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('sending','sent','failed')), message_id INTEGER, error TEXT,
 created_at TEXT NOT NULL, PRIMARY KEY(day,product_hash,chat_id)
);
CREATE INDEX telegram_sends_created ON telegram_sends(created_at);
