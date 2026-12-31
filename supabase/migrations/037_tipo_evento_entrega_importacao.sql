-- RotaScan — novo tipo de operação ENTREGA_IMPORTACAO (Entregas de Importação).
-- Fica em arquivo próprio: o Postgres só permite USAR um valor novo de enum
-- depois que o ALTER TYPE foi commitado (ver 027). Idempotente.

ALTER TYPE tipo_evento ADD VALUE IF NOT EXISTS 'ENTREGA_IMPORTACAO';
