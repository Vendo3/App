CREATE TABLE IF NOT EXISTS public.sumarios_diarios (
  data date PRIMARY KEY,
  planeado text NOT NULL CHECK (char_length(planeado) <= 1000),
  realizado text NOT NULL CHECK (char_length(realizado) <= 1000),
  versao integer NOT NULL DEFAULT 1
);
