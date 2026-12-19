-- Mejora 1.1: RGPD completo.
-- Ejecutar en Supabase SQL Editor DESPUÉS de schema.sql, phase2a_admin_access.sql,
-- phase2_5_notifications.sql y los scripts de fase 2C.
-- Idempotente: se puede ejecutar varias veces.

-- =========================
-- 1) CAMPOS DE CONSENTIMIENTO EN PROFILES
-- =========================
alter table public.profiles
  add column if not exists consent_given_at timestamptz,
  add column if not exists consent_version text,
  add column if not exists birth_date date,
  add column if not exists is_under_14 boolean not null default false,
  add column if not exists guardian_email text,
  add column if not exists guardian_consent_given_at timestamptz;

-- No se hace backfill de consentimiento: los usuarios existentes verán la
-- pantalla de consentimiento al entrar. Así se respeta el consentimiento explícito.

-- =========================
-- 2) SOLICITUDES DE CONSENTIMIENTO DEL TUTOR
-- =========================
create table if not exists public.guardian_consent_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  guardian_email text not null,
  token_hash text not null unique,
  consent_version text not null default '1.0',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  confirmed_at timestamptz
);

create index if not exists guardian_consent_requests_user_idx
  on public.guardian_consent_requests (user_id);

alter table public.guardian_consent_requests enable row level security;
-- Sin policies para authenticated/anon: solo service_role (Edge Functions).

-- =========================
-- 3) HELPER DE CONSENTIMIENTO VÁLIDO
-- =========================
create or replace function public.has_valid_consent(p_user uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = p_user
      and p.consent_given_at is not null
      and p.consent_version = '1.0'
      and (coalesce(p.is_under_14, false) = false or p.guardian_consent_given_at is not null)
  );
$$;

revoke all on function public.has_valid_consent(uuid) from public;
grant execute on function public.has_valid_consent(uuid) to authenticated;
grant execute on function public.has_valid_consent(uuid) to service_role;

-- =========================
-- 4) PROTEGER CAMPOS DE CONSENTIMIENTO FRONTE AL CLIENTE
-- =========================
-- El cliente puede seguir actualizando tutorial, timezone, notificaciones, etc.
-- Los campos RGPD solo los escribe la Edge Function con service_role.
create or replace function public.protect_gdpr_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
     and auth.role() = 'authenticated'
     and (
       new.consent_given_at is distinct from old.consent_given_at or
       new.consent_version is distinct from old.consent_version or
       new.birth_date is distinct from old.birth_date or
       new.is_under_14 is distinct from old.is_under_14 or
       new.guardian_email is distinct from old.guardian_email or
       new.guardian_consent_given_at is distinct from old.guardian_consent_given_at
     ) then
    raise exception 'Los campos de consentimiento solo pueden modificarse desde el servidor';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_gdpr_columns on public.profiles;
create trigger protect_gdpr_columns
  before update on public.profiles
  for each row execute procedure public.protect_gdpr_columns();

-- =========================
-- 5) ENDURECER INSERCIÓN DE REGISTROS
-- =========================
drop policy if exists "emotion_records_insert_own" on public.emotion_records;
create policy "emotion_records_insert_own"
  on public.emotion_records for insert to authenticated
  with check (user_id = auth.uid() and public.has_valid_consent(auth.uid()));

-- body_sensations no cambia: su política ya exige que el registro padre
-- pertenezca al usuario, y ese registro no puede crearse sin consentimiento.

-- =========================
-- 6) FK DE confirmed_by PARA BORRADO DE CUENTA
-- =========================
-- Eran NOT NULL REFERENCES auth.users sin ON DELETE y podían bloquear
-- auth.admin.deleteUser() cuando se borra una cuenta con rol admin.
do $$
declare
  r record;
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'ruler_dissonances'
      and column_name = 'confirmed_by'
  ) then
    for r in
      select conname, conrelid::regclass::text as tbl
      from pg_constraint
      where contype = 'f'
        and confrelid = 'auth.users'::regclass
        and conrelid = 'public.ruler_dissonances'::regclass
        and conname like '%confirmed_by%'
    loop
      execute format('alter table %s drop constraint %I', r.tbl, r.conname);
    end loop;
    execute 'alter table public.ruler_dissonances alter column confirmed_by drop not null';
    execute 'alter table public.ruler_dissonances add constraint ruler_dissonances_confirmed_by_fkey foreign key (confirmed_by) references auth.users(id) on delete set null';
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'ruler_dictionary_additions'
      and column_name = 'confirmed_by'
  ) then
    for r in
      select conname, conrelid::regclass::text as tbl
      from pg_constraint
      where contype = 'f'
        and confrelid = 'auth.users'::regclass
        and conrelid = 'public.ruler_dictionary_additions'::regclass
        and conname like '%confirmed_by%'
    loop
      execute format('alter table %s drop constraint %I', r.tbl, r.conname);
    end loop;
    execute 'alter table public.ruler_dictionary_additions alter column confirmed_by drop not null';
    execute 'alter table public.ruler_dictionary_additions add constraint ruler_dictionary_additions_confirmed_by_fkey foreign key (confirmed_by) references auth.users(id) on delete set null';
  end if;
end $$;
