BEGIN;
CREATE TABLE IF NOT EXISTS public.colaboradores (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome text NOT NULL CHECK (char_length(btrim(nome)) BETWEEN 1 AND 120)
);
CREATE TABLE IF NOT EXISTS public.faltas (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  colaborador_id integer NOT NULL REFERENCES public.colaboradores(id),
  data date NOT NULL,
  minutos integer NOT NULL CHECK (minutos BETWEEN 1 AND 1440)
);
CREATE TABLE IF NOT EXISTS public.horas_extra (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  colaborador_id integer NOT NULL REFERENCES public.colaboradores(id),
  data date NOT NULL,
  minutos integer NOT NULL CHECK (minutos BETWEEN 1 AND 1440)
);
CREATE INDEX IF NOT EXISTS faltas_data_idx ON public.faltas (data);
CREATE INDEX IF NOT EXISTS horas_extra_data_idx ON public.horas_extra (data);
COMMIT;
