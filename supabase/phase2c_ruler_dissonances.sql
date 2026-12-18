-- Fase 2C: disonancias confirmadas respecto al diccionario RULER.
-- Ejecutar manualmente en Supabase SQL Editor.
-- Idempotente: se puede ejecutar varias veces.
-- Requisito: haber ejecutado phase2a_admin_access.sql (define public.is_admin()).

create table if not exists public.ruler_dissonances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  record_id uuid not null references public.emotion_records(id) on delete cascade,
  feeling_word text not null,
  user_valence text not null check (user_valence in ('agradable', 'desagradable')),
  user_activation text not null check (user_activation in ('activa', 'desactiva')),
  user_valence_intensity integer check (user_valence_intensity between 1 and 5),
  user_activation_intensity integer check (user_activation_intensity between 1 and 5),
  expected_valence text not null check (expected_valence in ('agradable', 'desagradable')),
  expected_activation text not null check (expected_activation in ('activa', 'desactiva')),
  expected_intensity_valence integer check (expected_intensity_valence between 1 and 5),
  expected_intensity_activation integer check (expected_intensity_activation between 1 and 5),
  detection_type text not null check (detection_type in ('missing_in_dictionary', 'quadrant_mismatch')),
  confirmed_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (record_id)
);

create index if not exists ruler_dissonances_user_id_idx on public.ruler_dissonances (user_id);
create index if not exists ruler_dissonances_record_id_idx on public.ruler_dissonances (record_id);
create index if not exists ruler_dissonances_created_at_idx on public.ruler_dissonances (created_at desc);

alter table public.ruler_dissonances enable row level security;

drop policy if exists "ruler_dissonances_admin_select" on public.ruler_dissonances;
create policy "ruler_dissonances_admin_select"
  on public.ruler_dissonances for select
  to authenticated
  using (public.is_admin());

drop policy if exists "ruler_dissonances_admin_insert" on public.ruler_dissonances;
create policy "ruler_dissonances_admin_insert"
  on public.ruler_dissonances for insert
  to authenticated
  with check (public.is_admin() and confirmed_by = auth.uid());

drop policy if exists "ruler_dissonances_admin_update" on public.ruler_dissonances;
create policy "ruler_dissonances_admin_update"
  on public.ruler_dissonances for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin() and confirmed_by = auth.uid());

drop policy if exists "ruler_dissonances_admin_delete" on public.ruler_dissonances;
create policy "ruler_dissonances_admin_delete"
  on public.ruler_dissonances for delete
  to authenticated
  using (public.is_admin());
