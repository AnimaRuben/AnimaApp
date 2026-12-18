-- Fase 2C (ampliación): palabras añadidas al diccionario RULER desde el Panel 3.
-- Ejecutar manualmente en Supabase SQL Editor.
-- Idempotente: se puede ejecutar varias veces.
-- Requisito: haber ejecutado phase2a_admin_access.sql (define public.is_admin()).

create table if not exists public.ruler_dictionary_additions (
  id uuid primary key default gen_random_uuid(),
  word text not null,
  normalized_word text not null,
  quadrant text not null check (
    quadrant in (
      'desagradable|activa',
      'agradable|activa',
      'desagradable|desactiva',
      'agradable|desactiva'
    )
  ),
  confirmed_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (normalized_word)
);

create index if not exists ruler_dictionary_additions_normalized_word_idx
  on public.ruler_dictionary_additions (normalized_word);
create index if not exists ruler_dictionary_additions_created_at_idx
  on public.ruler_dictionary_additions (created_at desc);

alter table public.ruler_dictionary_additions enable row level security;

drop policy if exists "ruler_dictionary_additions_admin_select" on public.ruler_dictionary_additions;
create policy "ruler_dictionary_additions_admin_select"
  on public.ruler_dictionary_additions for select
  to authenticated
  using (public.is_admin());

drop policy if exists "ruler_dictionary_additions_admin_insert" on public.ruler_dictionary_additions;
create policy "ruler_dictionary_additions_admin_insert"
  on public.ruler_dictionary_additions for insert
  to authenticated
  with check (public.is_admin() and confirmed_by = auth.uid());

drop policy if exists "ruler_dictionary_additions_admin_update" on public.ruler_dictionary_additions;
create policy "ruler_dictionary_additions_admin_update"
  on public.ruler_dictionary_additions for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "ruler_dictionary_additions_admin_delete" on public.ruler_dictionary_additions;
create policy "ruler_dictionary_additions_admin_delete"
  on public.ruler_dictionary_additions for delete
  to authenticated
  using (public.is_admin());
