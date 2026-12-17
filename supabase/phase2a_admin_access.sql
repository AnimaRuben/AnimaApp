-- Fase 2A: acceso de administrador al panel.
-- Ejecutar manualmente en Supabase SQL Editor si falta el campo role o las políticas.
-- Idempotente: se puede ejecutar varias veces.

alter table public.profiles
  add column if not exists role text not null default 'user';

-- Para hacer admin a un usuario:
-- update public.profiles set role = 'admin' where email = 'tu-correo@ejemplo.com';

-- Helpers SECURITY DEFINER: evitan la recursión infinita de RLS cuando una
-- política sobre profiles necesita consultar profiles.
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- =========================
-- profiles
-- =========================
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

drop policy if exists "profiles_admin_select_all" on public.profiles;
create policy "profiles_admin_select_all"
  on public.profiles for select
  to authenticated
  using (public.is_admin());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- =========================
-- emotion_records
-- =========================
drop policy if exists "emotion_records_select_own" on public.emotion_records;
create policy "emotion_records_select_own"
  on public.emotion_records for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "emotion_records_admin_select_all" on public.emotion_records;
create policy "emotion_records_admin_select_all"
  on public.emotion_records for select
  to authenticated
  using (public.is_admin());

-- =========================
-- body_sensations (solo lectura admin; no se usa en Panel 1)
-- =========================
drop policy if exists "body_sensations_select_own" on public.body_sensations;
create policy "body_sensations_select_own"
  on public.body_sensations for select
  to authenticated
  using (
    exists (
      select 1
      from public.emotion_records r
      where r.id = body_sensations.record_id
        and r.user_id = auth.uid()
    )
  );

drop policy if exists "body_sensations_admin_select_all" on public.body_sensations;
create policy "body_sensations_admin_select_all"
  on public.body_sensations for select
  to authenticated
  using (public.is_admin());
