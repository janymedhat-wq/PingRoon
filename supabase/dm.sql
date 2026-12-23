alter table public.groups add column dm_key text unique;

create function public.are_friends(a uuid, b uuid) returns boolean language sql security definer set search_path = '' as $$
  select exists (select 1 from public.friendships where accepted and ((requester = a and addressee = b) or (requester = b and addressee = a)))
$$;
create function public.open_dm(friend uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare gid uuid; k text := least(auth.uid(), friend)::text || ':' || greatest(auth.uid(), friend)::text;
begin
  if not public.are_friends(auth.uid(), friend) then raise exception 'Add them as a friend first'; end if;
  insert into public.groups (name, owner, dm_key) values ('Direct message', auth.uid(), k) on conflict (dm_key) do nothing;
  select id into gid from public.groups where dm_key = k;
  insert into public.group_members values (gid, auth.uid()), (gid, friend) on conflict do nothing;
  return gid;
end $$;

-- a private chat stays between two people
create function public.no_extra_dm_members() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.groups where id = new.group_id and dm_key is not null and position(new.user_id::text in dm_key) = 0) then
    raise exception 'You cannot add people to a direct message';
  end if;
  return new;
end $$;
create trigger dm_members before insert on public.group_members for each row execute function public.no_extra_dm_members();

-- unfriending stops new direct messages
create policy "dm friends only" on public.messages as restrictive for insert to authenticated with check (
  not exists (select 1 from public.groups g join public.group_members m on m.group_id = g.id
    where g.id = messages.group_id and g.dm_key is not null and m.user_id <> auth.uid() and not public.are_friends(auth.uid(), m.user_id))
);
revoke execute on function public.are_friends(uuid, uuid), public.open_dm(uuid) from public, anon;
grant execute on function public.are_friends(uuid, uuid), public.open_dm(uuid) to authenticated;
