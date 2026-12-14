-- 0003: Contenido casero (Homebrew) por campaña.
-- Una sola tabla para todos los tipos: `kind` elige la plantilla y `fields`
-- guarda sus valores, así añadir un tipo nuevo no requiere migración.

CREATE TABLE IF NOT EXISTS public.homebrew_entries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  fields JSONB NOT NULL DEFAULT '{}'::jsonb,
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT homebrew_entries_campaign_client_uq UNIQUE (campaign_id, client_id),
  CONSTRAINT homebrew_entries_kind_check CHECK (
    kind IN ('monster', 'item', 'spell', 'race', 'class', 'rule')
  ),
  CONSTRAINT homebrew_entries_name_len CHECK (char_length(name) BETWEEN 1 AND 200)
);

CREATE INDEX IF NOT EXISTS homebrew_entries_campaign_kind_idx
  ON public.homebrew_entries(campaign_id, kind);

ALTER TABLE public.homebrew_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homebrew_entries FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS homebrew_entries_select_own ON public.homebrew_entries;
DROP POLICY IF EXISTS homebrew_entries_insert_own ON public.homebrew_entries;
DROP POLICY IF EXISTS homebrew_entries_update_own ON public.homebrew_entries;
DROP POLICY IF EXISTS homebrew_entries_delete_own ON public.homebrew_entries;

CREATE POLICY homebrew_entries_select_own ON public.homebrew_entries
  FOR SELECT TO authenticated USING (public.is_campaign_owner(campaign_id));
CREATE POLICY homebrew_entries_insert_own ON public.homebrew_entries
  FOR INSERT TO authenticated WITH CHECK (public.is_campaign_owner(campaign_id));
CREATE POLICY homebrew_entries_update_own ON public.homebrew_entries
  FOR UPDATE TO authenticated USING (public.is_campaign_owner(campaign_id))
  WITH CHECK (public.is_campaign_owner(campaign_id));
CREATE POLICY homebrew_entries_delete_own ON public.homebrew_entries
  FOR DELETE TO authenticated USING (public.is_campaign_owner(campaign_id));

REVOKE ALL ON public.homebrew_entries FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.homebrew_entries TO authenticated;
