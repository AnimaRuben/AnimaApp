-- =========================================================
-- FASE 2.5: PUSH + HORARIOS + TUTORIAL PWA
-- Ejecutar después de supabase/schema.sql
-- =========================================================

create extension if not exists pgcrypto;
-- Habilita también desde Dashboard > Database > Extensions si hace falta:
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- =========================
-- 1) PERFIL: campos nuevos
-- =========================
alter table public.profiles
  add column if not exists has_seen_pwa_tutorial boolean not null default false,
  add column if not exists timezone text not null default 'Europe/Madrid',
  add column if not exists notifications_enabled boolean not null default false;

-- Las políticas RLS existentes de profiles (select/insert/update propias)
-- ya cubren estas columnas.

-- =========================
-- 2) SUSCRIPCIONES PUSH
-- =========================
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

create index if not exists push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists "push_subscriptions_select_own" on public.push_subscriptions;
create policy "push_subscriptions_select_own"
  on public.push_subscriptions for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "push_subscriptions_insert_own" on public.push_subscriptions;
create policy "push_subscriptions_insert_own"
  on public.push_subscriptions for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "push_subscriptions_update_own" on public.push_subscriptions;
create policy "push_subscriptions_update_own"
  on public.push_subscriptions for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "push_subscriptions_delete_own" on public.push_subscriptions;
create policy "push_subscriptions_delete_own"
  on public.push_subscriptions for delete
  to authenticated
  using (user_id = auth.uid());

-- =========================
-- 3) HORARIOS DE NOTIFICACIÓN
-- =========================
create table if not exists public.notification_schedule (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  scheduled_at timestamptz not null,
  local_date date not null,
  sent boolean not null default false,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, scheduled_at)
);

create index if not exists notification_schedule_pending_idx
  on public.notification_schedule (scheduled_at)
  where sent = false;

create index if not exists notification_schedule_user_date_idx
  on public.notification_schedule (user_id, local_date);

alter table public.notification_schedule enable row level security;

drop policy if exists "notification_schedule_select_own" on public.notification_schedule;
create policy "notification_schedule_select_own"
  on public.notification_schedule for select
  to authenticated
  using (user_id = auth.uid());

-- No hay políticas insert/update/delete para authenticated:
-- la generación y el marcado como enviado lo hacen funciones SECURITY DEFINER / service_role.

-- =========================
-- 4) GENERACIÓN DE 4 HORARIOS ALEATORIOS (hora local)
-- =========================
-- Genera 4 horarios para un usuario en una fecha local concreta.
-- Distribución: 1 en 08:00-11:59, 1 en 12:00-15:59, 1 en 16:00-19:59, 1 en 20:00-23:59.
-- Idempotente: no duplica si ya existen horarios para ese usuario+fecha.
create or replace function public.generate_notification_schedule_for_user(
  p_user_id uuid,
  p_local_date date
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tz text;
  v_slot_start_hour int;
  v_minute_offset int;
  v_local_ts timestamp;
begin
  -- Evitar duplicados para el mismo día local
  if exists (
    select 1 from public.notification_schedule
    where user_id = p_user_id and local_date = p_local_date
  ) then
    return;
  end if;

  select coalesce(timezone, 'Europe/Madrid') into v_tz
  from public.profiles where id = p_user_id;

  if v_tz is null or v_tz = '' then
    v_tz := 'Europe/Madrid';
  end if;

  -- 4 ventanas: 08:00, 12:00, 16:00, 20:00 (cada una de 4 horas = 240 minutos)
  for v_slot_start_hour in select unnest(array[8, 12, 16, 20]) loop
    v_minute_offset := floor(random() * 240)::int; -- 0..239
    v_local_ts := (p_local_date::timestamp + make_interval(hours => v_slot_start_hour, mins => v_minute_offset));

    insert into public.notification_schedule (user_id, scheduled_at, local_date)
    values (
      p_user_id,
      -- interpreta la hora como local del usuario y la convierte a timestamptz (UTC)
      (v_local_ts at time zone v_tz),
      p_local_date
    )
    on conflict (user_id, scheduled_at) do nothing;
  end loop;
end;
$$;

-- Genera horarios de "hoy" (según la zona horaria de cada usuario)
-- para todos los usuarios que tienen al menos una suscripción push.
create or replace function public.generate_daily_schedules()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_local_date date;
begin
  for r in
    select distinct s.user_id, coalesce(p.timezone, 'Europe/Madrid') as tz
    from public.push_subscriptions s
    join public.profiles p on p.id = s.user_id
  loop
    v_local_date := (now() at time zone r.tz)::date;
    perform public.generate_notification_schedule_for_user(r.user_id, v_local_date);
  end loop;
end;
$$;

-- RPC para que el cliente asegure el horario de "hoy" al activar notificaciones.
-- Solo permite generar para el propio usuario autenticado.
create or replace function public.ensure_today_schedule()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_tz text;
  v_local_date date;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'No autenticado';
  end if;

  select coalesce(timezone, 'Europe/Madrid') into v_tz
  from public.profiles where id = v_uid;

  v_local_date := (now() at time zone v_tz)::date;
  perform public.generate_notification_schedule_for_user(v_uid, v_local_date);
end;
$$;

grant execute on function public.ensure_today_schedule() to authenticated;
