-- 0002: Persistencia relacional de la campaña desde Route Handlers.
-- Compatible con las tablas creadas por schema.sql y 0001_security_hardening.sql.

ALTER TABLE public.monsters
  ADD COLUMN IF NOT EXISTS client_id TEXT,
  ADD COLUMN IF NOT EXISTS legendary JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.spells
  ADD COLUMN IF NOT EXISTS campaign_id UUID REFERENCES public.campaigns(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS client_id TEXT;
ALTER TABLE public.npcs
  ADD COLUMN IF NOT EXISTS client_id TEXT,
  ADD COLUMN IF NOT EXISTS statblock JSONB;
ALTER TABLE public.items
  ADD COLUMN IF NOT EXISTS client_id TEXT,
  ADD COLUMN IF NOT EXISTS quantity INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS equipped BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS attuned BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_modified_by TEXT;
ALTER TABLE public.initiative_combatants
  ADD COLUMN IF NOT EXISTS client_id TEXT,
  ADD COLUMN IF NOT EXISTS hp_temp INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS condition_rounds JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS dex_mod INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.dm_notes
  ADD COLUMN IF NOT EXISTS client_id TEXT;

-- Mantén las IDs públicas de la aplicación separadas de las UUID de Postgres.
UPDATE public.monsters SET client_id = id::text WHERE client_id IS NULL AND campaign_id IS NOT NULL;
UPDATE public.spells SET client_id = id::text WHERE client_id IS NULL AND campaign_id IS NOT NULL;
UPDATE public.npcs SET client_id = id::text WHERE client_id IS NULL AND campaign_id IS NOT NULL;
UPDATE public.items SET client_id = id::text WHERE client_id IS NULL AND campaign_id IS NOT NULL;
UPDATE public.initiative_combatants SET client_id = id::text WHERE client_id IS NULL AND encounter_id IS NOT NULL;
UPDATE public.dm_notes SET client_id = id::text WHERE client_id IS NULL AND campaign_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS monsters_campaign_client_id_uq ON public.monsters(campaign_id, client_id);
CREATE UNIQUE INDEX IF NOT EXISTS spells_campaign_client_id_uq ON public.spells(campaign_id, client_id);
CREATE UNIQUE INDEX IF NOT EXISTS npcs_campaign_client_id_uq ON public.npcs(campaign_id, client_id);
CREATE UNIQUE INDEX IF NOT EXISTS items_campaign_client_id_uq ON public.items(campaign_id, client_id);
CREATE UNIQUE INDEX IF NOT EXISTS initiative_encounter_client_id_uq ON public.initiative_combatants(encounter_id, client_id);
CREATE UNIQUE INDEX IF NOT EXISTS dm_notes_campaign_client_id_uq ON public.dm_notes(campaign_id, client_id);

CREATE TABLE IF NOT EXISTS public.party_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL,
  name TEXT NOT NULL,
  class_name TEXT NOT NULL DEFAULT 'Aventurero',
  level INTEGER NOT NULL DEFAULT 1,
  ac INTEGER NOT NULL DEFAULT 10,
  max_hp INTEGER NOT NULL DEFAULT 1,
  wis_mod INTEGER NOT NULL DEFAULT 0,
  passive_perception INTEGER,
  initiative INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT party_members_campaign_client_uq UNIQUE (campaign_id, client_id),
  CONSTRAINT party_members_name_len CHECK (char_length(name) BETWEEN 1 AND 200),
  CONSTRAINT party_members_level_range CHECK (level BETWEEN 1 AND 20),
  CONSTRAINT party_members_hp_range CHECK (max_hp >= 1)
);

ALTER TABLE public.party_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.party_members FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS party_members_select_own ON public.party_members;
DROP POLICY IF EXISTS party_members_insert_own ON public.party_members;
DROP POLICY IF EXISTS party_members_update_own ON public.party_members;
DROP POLICY IF EXISTS party_members_delete_own ON public.party_members;
CREATE POLICY party_members_select_own ON public.party_members
  FOR SELECT TO authenticated USING (public.is_campaign_owner(campaign_id));
CREATE POLICY party_members_insert_own ON public.party_members
  FOR INSERT TO authenticated WITH CHECK (public.is_campaign_owner(campaign_id));
CREATE POLICY party_members_update_own ON public.party_members
  FOR UPDATE TO authenticated USING (public.is_campaign_owner(campaign_id))
  WITH CHECK (public.is_campaign_owner(campaign_id));
CREATE POLICY party_members_delete_own ON public.party_members
  FOR DELETE TO authenticated USING (public.is_campaign_owner(campaign_id));

REVOKE ALL ON public.party_members FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.party_members TO authenticated;

-- Los hechizos con campaign_id son privados de la campaña; los compendios globales
-- conservan campaign_id NULL y siguen siendo legibles por usuarios autenticados.
DROP POLICY IF EXISTS spells_select_authenticated ON public.spells;
DROP POLICY IF EXISTS spells_insert_own ON public.spells;
DROP POLICY IF EXISTS spells_update_own ON public.spells;
DROP POLICY IF EXISTS spells_delete_own ON public.spells;
CREATE POLICY spells_select_authenticated ON public.spells
  FOR SELECT TO authenticated
  USING (campaign_id IS NULL OR public.is_campaign_owner(campaign_id));
CREATE POLICY spells_insert_own ON public.spells
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() AND (campaign_id IS NULL OR public.is_campaign_owner(campaign_id)));
CREATE POLICY spells_update_own ON public.spells
  FOR UPDATE TO authenticated
  USING (created_by = auth.uid() AND (campaign_id IS NULL OR public.is_campaign_owner(campaign_id)))
  WITH CHECK (created_by = auth.uid() AND (campaign_id IS NULL OR public.is_campaign_owner(campaign_id)));
CREATE POLICY spells_delete_own ON public.spells
  FOR DELETE TO authenticated
  USING (created_by = auth.uid() AND (campaign_id IS NULL OR public.is_campaign_owner(campaign_id)));

-- Los combatientes siguen protegidos por encounter -> campaign.
DROP POLICY IF EXISTS party_members_public_access ON public.party_members;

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
    IF TG_TABLE_NAME <> 'campaigns' AND NEW.campaign_id IS DISTINCT FROM OLD.campaign_id THEN
      RAISE EXCEPTION 'Campo inmutable no puede modificarse: campaign_id';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_protect_immutable ON public.party_members;
CREATE TRIGGER trg_protect_immutable BEFORE UPDATE ON public.party_members
  FOR EACH ROW EXECUTE FUNCTION public.protect_immutable_columns();
