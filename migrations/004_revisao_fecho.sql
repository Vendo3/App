ALTER TABLE public.faltas ADD COLUMN IF NOT EXISTS revisto boolean NOT NULL DEFAULT false;
ALTER TABLE public.horas_extra ADD COLUMN IF NOT EXISTS revisto boolean NOT NULL DEFAULT false;
