-- Extensión para generar UUIDs (normalmente ya está activa en Supabase)
create extension if not exists "pgcrypto";

-- =========================
-- 1) PERFIL DE USUARIO
-- =========================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  has_seen_tutorial boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Crear perfil automáticamente cuando alguien se registra
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- =========================
-- 2) REGISTRO EMOCIONAL
-- =========================
create table public.emotion_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  valence text not null check (valence in ('agradable', 'desagradable')),
  valence_intensity integer not null check (valence_intensity between 1 and 5),
  activation text not null check (activation in ('activa', 'desactiva')),
  activation_intensity integer not null check (activation_intensity between 1 and 5),
  feeling_word text not null check (char_length(trim(feeling_word)) > 0),
  description text check (description is null or char_length(description) <= 140),
  created_at timestamptz not null default now()
);

create index emotion_records_user_id_idx on public.emotion_records (user_id);
create index emotion_records_created_at_idx on public.emotion_records (created_at desc);

-- =========================
-- 3) SENSACIONES CORPORALES
-- =========================
create table public.body_sensations (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.emotion_records(id) on delete cascade,
  body_part text not null check (char_length(trim(body_part)) > 0),
  sensation text not null check (char_length(trim(sensation)) > 0),
  intensity integer not null check (intensity between 1 and 5),
  created_at timestamptz not null default now()
);

create index body_sensations_record_id_idx on public.body_sensations (record_id);

-- =========================
-- 4) RLS (SEGURIDAD)
-- =========================
alter table public.profiles enable row level security;
alter table public.emotion_records enable row level security;
alter table public.body_sensations enable row level security;

-- PROFILES: cada usuario solo ve/modifica su propio perfil
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- EMOTION_RECORDS: cada usuario solo ve/crea sus registros
create policy "emotion_records_select_own"
  on public.emotion_records for select
  to authenticated
  using (user_id = auth.uid());

create policy "emotion_records_insert_own"
  on public.emotion_records for insert
  to authenticated
  with check (user_id = auth.uid());

-- BODY_SENSATIONS: acceso solo si el registro padre pertenece al usuario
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

create policy "body_sensations_insert_own"
  on public.body_sensations for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.emotion_records r
      where r.id = body_sensations.record_id
        and r.user_id = auth.uid()
    )
  );
