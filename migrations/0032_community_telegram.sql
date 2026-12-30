-- Convite público do grupo/canal do Telegram de cada comunidade (opcional, exibido na landing ao lado do WhatsApp).
ALTER TABLE communities ADD COLUMN telegram_url TEXT;
