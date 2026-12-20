-- =============================================================
-- La Maison de la Destinée — Centre Eden Bingerville
-- Schéma Supabase : comptes, rôles, publications, médias, RLS
--
-- À exécuter : Supabase Dashboard → SQL Editor → New query
--             → coller tout ce fichier → Run
-- =============================================================

-- 1. Table des profils (liée aux comptes Auth)
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text,
  full_name  text,
  role       text not null default 'membre'
             check (role in ('admin', 'pasteur', 'membre')),
  created_at timestamptz not null default now()
);

-- 2. Table des publications
do $$ begin
  create type public.post_type as enum ('enseignement', 'pensee', 'citation', 'annonce');
exception when duplicate_object then null;
end $$;

create table if not exists public.posts (
  id         uuid primary key default gen_random_uuid(),
  author_id  uuid references auth.users (id) on delete set null default auth.uid(),
  type       public.post_type not null default 'enseignement',
  title      text not null check (char_length(title) between 1 and 200),
  reference  text,
  body       text not null check (char_length(body) between 1 and 5000),
  media_url  text,
  media_type text check (media_type in ('image', 'audio', 'video')),
  created_at timestamptz not null default now()
);

create index if not exists posts_created_at_idx on public.posts (created_at desc);
create index if not exists posts_type_idx on public.posts (type);

-- 3. Fonction : l'utilisateur connecté est-il admin ou pasteur ?
--    (security definer : évite la récursion RLS sur profiles)
create or replace function public.is_staff()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'pasteur')
  );
$$;

-- 4. Déclencheur : création automatique du profil à l'inscription
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name',
             split_part(coalesce(new.email, ''), '@', 1)),
    'membre'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 5. Déclencheur : seul un admin/pasteur (ou le service) peut changer un rôle
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    if current_user in ('postgres', 'service_role') then
      return new;
    end if;
    if auth.uid() is null or not public.is_staff() then
      raise exception 'Seul un administrateur peut modifier les rôles.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- 6. RLS — profils
alter table public.profiles enable row level security;

drop policy if exists "profiles_read_own_or_staff" on public.profiles;
create policy "profiles_read_own_or_staff"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id or public.is_staff());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- (pas de policy DELETE : un compte ne se supprime pas lui-même)

-- 7. RLS — publications
alter table public.posts enable row level security;

drop policy if exists "posts_public_read" on public.posts;
create policy "posts_public_read"
  on public.posts for select
  using (true);

drop policy if exists "posts_staff_insert" on public.posts;
create policy "posts_staff_insert"
  on public.posts for insert
  to authenticated
  with check (auth.uid() is not null
              and author_id = auth.uid()
              and public.is_staff());

drop policy if exists "posts_staff_update" on public.posts;
create policy "posts_staff_update"
  on public.posts for update
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "posts_staff_delete" on public.posts;
create policy "posts_staff_delete"
  on public.posts for delete
  to authenticated
  using (public.is_staff());

-- 8. Bucket de stockage des médias (images, audio, vidéo) — lecture publique
insert into storage.buckets (id, name, public)
values ('medias', 'medias', true)
on conflict (id) do nothing;

drop policy if exists "medias_public_read" on storage.objects;
create policy "medias_public_read"
  on storage.objects for select
  using (bucket_id = 'medias');

drop policy if exists "medias_staff_insert" on storage.objects;
create policy "medias_staff_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'medias' and public.is_staff());

drop policy if exists "medias_staff_update" on storage.objects;
create policy "medias_staff_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'medias' and public.is_staff());

drop policy if exists "medias_staff_delete" on storage.objects;
create policy "medias_staff_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'medias' and public.is_staff());

-- =============================================================
-- 9. PROMOTION DU PREMIER ADMINISTRATEUR (après inscription)
--    Remplacer l'e-mail ci-dessous par le vôtre, puis exécuter :
--
-- insert into public.profiles (id, email, full_name, role)
-- select id, email,
--        coalesce(raw_user_meta_data ->> 'full_name', split_part(email, '@', 1)),
--        'admin'
-- from auth.users
-- where email = 'votre@email.com'
-- on conflict (id) do update set role = 'admin';
-- =============================================================
