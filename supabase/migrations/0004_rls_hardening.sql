-- =====================================================================
-- 0004: Triggers de inmutabilidad y updated_at para party_members y
-- homebrew_entries (cierra los huecos de 0002 y 0003).
-- =====================================================================

ALTER TABLE public.party_members
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- Protege columnas inmutables en todas las tablas (incluye encounter_id
-- en initiative_combatants, que no tiene campaign_id directo).
CREATE OR REPLACE FUNCTION public.protect_immutable_columns()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'Campo inmutable no puede modificarse: id';
    END IF;
    IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Campo inmutable no puede modificarse: created_at';
    END IF;
    IF TG_TABLE_NAME = 'campaigns' AND NEW.dm_user_id IS DISTINCT FROM OLD.dm_user_id THEN
      RAISE EXCEPTION 'Campo inmutable no puede modificarse: dm_user_id';
    END IF;
    IF TG_TABLE_NAME = 'initiative_combatants' AND NEW.encounter_id IS DISTINCT FROM OLD.encounter_id THEN
      RAISE EXCEPTION 'Campo inmutable no puede modificarse: encounter_id';
    END IF;
    IF TG_TABLE_NAME NOT IN ('campaigns', 'initiative_combatants') AND NEW.campaign_id IS DISTINCT FROM OLD.campaign_id THEN
      RAISE EXCEPTION 'Campo inmutable no puede modificarse: campaign_id';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Trigger de updated_at en homebrew_entries y party_members
DROP TRIGGER IF EXISTS trg_set_updated_at ON public.homebrew_entries;
CREATE TRIGGER trg_set_updated_at
  BEFORE UPDATE ON public.homebrew_entries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_set_updated_at ON public.party_members;
CREATE TRIGGER trg_set_updated_at
  BEFORE UPDATE ON public.party_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Trigger de columnas inmutables en homebrew_entries y party_members
DROP TRIGGER IF EXISTS trg_protect_immutable ON public.homebrew_entries;
CREATE TRIGGER trg_protect_immutable
  BEFORE UPDATE ON public.homebrew_entries
  FOR EACH ROW EXECUTE FUNCTION public.protect_immutable_columns();

DROP TRIGGER IF EXISTS trg_protect_immutable ON public.party_members;
CREATE TRIGGER trg_protect_immutable
  BEFORE UPDATE ON public.party_members
  FOR EACH ROW EXECUTE FUNCTION public.protect_immutable_columns();
