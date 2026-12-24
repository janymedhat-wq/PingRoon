alter table public.groups add column picture text;

create function public.update_group(gid uuid, new_name text, new_picture text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if new_picture is not null and new_picture !~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/avatars/' then
    raise exception 'Invalid picture';
  end if;
  update public.groups set name = trim(new_name), picture = new_picture where id = gid and owner = auth.uid() and dm_key is null;
  if not found then raise exception 'Only the group owner can change this'; end if;
end $$;

create function public.remove_member(gid uuid, member uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if member = auth.uid() or not exists (select 1 from public.groups where id = gid and owner = auth.uid() and dm_key is null) then
    raise exception 'Only the group owner can remove people';
  end if;
  delete from public.group_members where group_id = gid and user_id = member;
end $$;

create function public.leave_group(gid uuid) returns void language plpgsql security definer set search_path = '' as $$
declare next_owner uuid;
begin
  if not public.is_member(gid) or exists (select 1 from public.groups where id = gid and dm_key is not null) then
    raise exception 'You cannot leave this chat';
  end if;
  delete from public.group_members where group_id = gid and user_id = auth.uid();
  select user_id into next_owner from public.group_members where group_id = gid limit 1;
  if next_owner is null then
    delete from public.groups where id = gid;
  else
    update public.groups set owner = next_owner where id = gid and owner = auth.uid();
  end if;
end $$;

revoke execute on function public.update_group(uuid, text, text), public.remove_member(uuid, uuid), public.leave_group(uuid) from public, anon;
grant execute on function public.update_group(uuid, text, text), public.remove_member(uuid, uuid), public.leave_group(uuid) to authenticated;
