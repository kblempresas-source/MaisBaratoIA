-- Família do produto (primeiras palavras significativas do título) para não repetir variações quase iguais no mesmo grupo e dia.
ALTER TABLE telegram_sends ADD COLUMN family TEXT;
