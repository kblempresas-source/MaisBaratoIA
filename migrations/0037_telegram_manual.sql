-- Envios do botão manual não contam no ritmo automático (1 por grupo em cada horário do dia).
ALTER TABLE telegram_sends ADD COLUMN manual INTEGER NOT NULL DEFAULT 0;
