-- Fase 2A: acceso de administrador al panel.
-- Ejecutar manualmente en Supabase SQL Editor si falta el campo role o las políticas.
-- Idempotente: se puede ejecutar varias veces.

alter table public.profiles
  add column if not exists role text not null default 'user';

-- Para hacer admin a un usuario:
-- update public.profiles set role = 'admin' where email = 'tu-correo@ejemplo.com';

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

drop policy if exists "profiles_admin_select_all" on public.profiles;
create policy "profiles_admin_select_all"
  on public.profiles for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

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

drop policy if exists "emotion_records_select_own" on public.emotion_records;
create policy "emotion_records_select_own"
  on public.emotion_records for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "emotion_records_admin_select_all" on public.emotion_records;
create policy "emotion_records_admin_select_all"
  on public.emotion_records for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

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
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );
