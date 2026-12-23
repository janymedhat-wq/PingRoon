create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9_]{3,30}$'),
  avatar_url text
);
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 50),
  owner uuid not null references public.profiles
);
create table public.group_members (
  group_id uuid references public.groups on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  primary key (group_id, user_id)
);
create table public.messages (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create function public.new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username)
  values (new.id, 'user_' || substr(replace(new.id::text, '-', ''), 1, 10));
  return new;
end $$;
create trigger on_signup after insert on auth.users for each row execute function public.new_user();
-- accounts made before this script
insert into public.profiles (id, username)
select id, 'user_' || substr(replace(id::text, '-', ''), 1, 10) from auth.users;

create function public.is_member(gid uuid) returns boolean language sql security definer set search_path = '' as $$
  select exists (select 1 from public.group_members where group_id = gid and user_id = auth.uid())
$$;
create function public.create_group(group_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  insert into public.groups (name, owner) values (group_name, auth.uid()) returning id into gid;
  insert into public.group_members values (gid, auth.uid());
  return gid;
end $$;
create function public.add_member(gid uuid, friend text) returns void language plpgsql security definer set search_path = '' as $$
declare fid uuid;
begin
  if not exists (select 1 from public.groups where id = gid and owner = auth.uid()) then
    raise exception 'Only the group owner can add people';
  end if;
  select id into fid from public.profiles where username = lower(friend);
  if fid is null then raise exception 'No user with that username'; end if;
  insert into public.group_members values (gid, fid) on conflict do nothing;
end $$;
revoke execute on function public.create_group(text), public.add_member(uuid, text) from public, anon;
grant execute on function public.create_group(text), public.add_member(uuid, text), public.is_member(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.messages enable row level security;
grant select on public.profiles, public.groups, public.group_members, public.messages to authenticated;
grant update (username, avatar_url) on public.profiles to authenticated;
grant insert (group_id, body) on public.messages to authenticated;

create policy "read profiles" on public.profiles for select to authenticated using (true);
create policy "edit own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "read my groups" on public.groups for select to authenticated using (public.is_member(id));
create policy "read members" on public.group_members for select to authenticated using (public.is_member(group_id));
create policy "read messages" on public.messages for select to authenticated using (public.is_member(group_id));
create policy "send messages" on public.messages for insert to authenticated with check (user_id = auth.uid() and public.is_member(group_id));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/png','image/jpeg','image/webp','image/gif']);
create policy "own avatar read" on storage.objects for select to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own avatar add" on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own avatar change" on storage.objects for update to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

alter publication supabase_realtime add table public.messages, public.group_members;
