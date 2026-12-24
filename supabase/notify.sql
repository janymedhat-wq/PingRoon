create table public.reads (
  user_id uuid not null references public.profiles on delete cascade,
  group_id uuid not null references public.groups on delete cascade,
  last_id bigint not null,
  primary key (user_id, group_id)
);
-- no policies: only the two functions below can use this table
alter table public.reads enable row level security;
-- messages sent before today count as read
insert into public.reads
select gm.user_id, gm.group_id, max(m.id) from public.group_members gm join public.messages m using (group_id) group by 1, 2;

create function public.mark_read(gid uuid) returns void language sql security definer set search_path = '' as $$
  insert into public.reads select auth.uid(), gid, coalesce(max(id), 0) from public.messages where group_id = gid and public.is_member(gid)
  having public.is_member(gid)
  on conflict (user_id, group_id) do update set last_id = excluded.last_id
$$;
create function public.unread() returns table (group_id uuid, dm_key text, n bigint) language sql security definer set search_path = '' as $$
  select m.group_id, g.dm_key, count(*) from public.messages m
  join public.group_members gm on gm.group_id = m.group_id and gm.user_id = auth.uid()
  join public.groups g on g.id = m.group_id
  left join public.reads r on r.group_id = m.group_id and r.user_id = auth.uid()
  where m.id > coalesce(r.last_id, 0) and m.user_id <> auth.uid()
  group by m.group_id, g.dm_key
$$;
revoke execute on function public.mark_read(uuid), public.unread() from public, anon;
grant execute on function public.mark_read(uuid), public.unread() to authenticated;
