create extension if not exists pgcrypto;

do $$
begin
  create type public.document_role as enum ('OWNER', 'EDITOR', 'VIEWER');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  name text not null,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null default '',
  owner_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.document_members (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.document_role not null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (document_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  content text not null default '',
  file_url text,
  file_name text,
  created_at timestamptz not null default timezone('utc', now()),
  constraint messages_content_or_file_check check (char_length(content) > 0 or file_url is not null)
);

grant usage on schema public to anon, authenticated;
grant usage on type public.document_role to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.documents to authenticated;
grant select, insert, update, delete on public.document_members to authenticated;
grant select, insert, update, delete on public.messages to authenticated;

create index if not exists documents_owner_id_idx on public.documents (owner_id);
create index if not exists document_members_user_id_idx on public.document_members (user_id);
create index if not exists document_members_document_id_idx on public.document_members (document_id);
create index if not exists messages_document_id_created_at_idx on public.messages (document_id, created_at desc);

create or replace function public.handle_profile_sync()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, name)
  values (
    new.id,
    new.email,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(coalesce(new.email, ''), '@', 1),
      'Workspace Member'
    )
  )
  on conflict (id) do update
  set
    email = excluded.email,
    name = excluded.name;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert or update of email, raw_user_meta_data on auth.users
for each row
execute procedure public.handle_profile_sync();

insert into public.profiles (id, email, name)
select
  users.id,
  users.email,
  coalesce(
    nullif(users.raw_user_meta_data ->> 'name', ''),
    split_part(coalesce(users.email, ''), '@', 1),
    'Workspace Member'
  )
from auth.users as users
where users.email is not null
on conflict (id) do update
set
  email = excluded.email,
  name = excluded.name;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create or replace function public.sync_document_owner_membership()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.document_members (document_id, user_id, role)
  values (new.id, new.owner_id, 'OWNER')
  on conflict (document_id, user_id) do update
  set role = 'OWNER';

  return new;
end;
$$;

create or replace function public.is_document_owner(target_document_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.documents
    where id = target_document_id
      and owner_id = auth.uid()
  );
$$;

create or replace function public.is_document_member(target_document_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.document_members
    where document_id = target_document_id
      and user_id = auth.uid()
  );
$$;

create or replace function public.has_document_role(
  target_document_id uuid,
  allowed_roles public.document_role[]
)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.document_members
    where document_id = target_document_id
      and user_id = auth.uid()
      and role = any(allowed_roles)
  );
$$;

create or replace function public.create_document(document_title text default 'Untitled Document')
returns table (
  id uuid,
  title text,
  content text,
  owner_id uuid
)
language plpgsql
security definer
set search_path = public
as $$
declare
  current_user_id uuid;
  normalized_title text;
begin
  current_user_id := auth.uid();

  if current_user_id is null then
    raise exception 'Please sign in again.';
  end if;

  normalized_title := nullif(trim(coalesce(document_title, '')), '');

  insert into public.documents (title, owner_id)
  values (coalesce(normalized_title, 'Untitled Document'), current_user_id)
  returning documents.id, documents.title, documents.content, documents.owner_id
  into id, title, content, owner_id;

  return next;
end;
$$;

drop trigger if exists touch_documents_updated_at on public.documents;
create trigger touch_documents_updated_at
before update on public.documents
for each row
execute procedure public.touch_updated_at();

drop trigger if exists sync_document_owner_membership on public.documents;
create trigger sync_document_owner_membership
after insert on public.documents
for each row
execute procedure public.sync_document_owner_membership();

alter table public.profiles enable row level security;
alter table public.documents enable row level security;
alter table public.document_members enable row level security;
alter table public.messages enable row level security;

grant execute on function public.is_document_owner(uuid) to authenticated;
grant execute on function public.is_document_member(uuid) to authenticated;
grant execute on function public.has_document_role(uuid, public.document_role[]) to authenticated;
grant execute on function public.create_document(text) to authenticated;

drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated"
on public.profiles
for select
to authenticated
using (true);

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self"
on public.profiles
for insert
to authenticated
with check (id = auth.uid());

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self"
on public.profiles
for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "documents_select_members" on public.documents;
create policy "documents_select_members"
on public.documents
for select
to authenticated
using (public.is_document_owner(id) or public.is_document_member(id));

drop policy if exists "documents_insert_owner" on public.documents;
create policy "documents_insert_owner"
on public.documents
for insert
to authenticated
with check (owner_id = auth.uid());

drop policy if exists "documents_update_editors" on public.documents;
create policy "documents_update_editors"
on public.documents
for update
to authenticated
using (public.has_document_role(id, array['OWNER', 'EDITOR']::public.document_role[]))
with check (public.has_document_role(id, array['OWNER', 'EDITOR']::public.document_role[]));

drop policy if exists "documents_delete_owner" on public.documents;
create policy "documents_delete_owner"
on public.documents
for delete
to authenticated
using (public.is_document_owner(id));

drop policy if exists "document_members_select_members" on public.document_members;
create policy "document_members_select_members"
on public.document_members
for select
to authenticated
using (public.is_document_owner(document_id) or public.is_document_member(document_id));

drop policy if exists "document_members_insert_owner" on public.document_members;
create policy "document_members_insert_owner"
on public.document_members
for insert
to authenticated
with check (public.is_document_owner(document_id));

drop policy if exists "document_members_update_owner" on public.document_members;
create policy "document_members_update_owner"
on public.document_members
for update
to authenticated
using (public.is_document_owner(document_id))
with check (public.is_document_owner(document_id));

drop policy if exists "document_members_delete_owner" on public.document_members;
create policy "document_members_delete_owner"
on public.document_members
for delete
to authenticated
using (public.is_document_owner(document_id));

drop policy if exists "messages_select_members" on public.messages;
create policy "messages_select_members"
on public.messages
for select
to authenticated
using (public.is_document_owner(document_id) or public.is_document_member(document_id));

drop policy if exists "messages_insert_editors" on public.messages;
create policy "messages_insert_editors"
on public.messages
for insert
to authenticated
with check (
  sender_id = auth.uid()
  and public.has_document_role(document_id, array['OWNER', 'EDITOR']::public.document_role[])
);

insert into public.document_members (document_id, user_id, role)
select documents.id, documents.owner_id, 'OWNER'::public.document_role
from public.documents as documents
on conflict (document_id, user_id) do update
set role = 'OWNER';

insert into storage.buckets (id, name, public)
values ('syncdoc-uploads', 'syncdoc-uploads', true)
on conflict (id) do update
set public = excluded.public;

drop policy if exists "syncdoc_uploads_authenticated_insert" on storage.objects;
create policy "syncdoc_uploads_authenticated_insert"
on storage.objects
for insert
to authenticated
with check (bucket_id = 'syncdoc-uploads');

drop policy if exists "syncdoc_uploads_public_read" on storage.objects;
create policy "syncdoc_uploads_public_read"
on storage.objects
for select
to public
using (bucket_id = 'syncdoc-uploads');
