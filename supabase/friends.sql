create table public.friendships (
  requester uuid not null references public.profiles on delete cascade,
  addressee uuid not null references public.profiles on delete cascade,
  accepted boolean not null default false,
  primary key (requester, addressee),
  check (requester <> addressee)
);
create unique index one_per_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
alter table public.friendships enable row level security;
grant select, delete on public.friendships to authenticated;
grant update (accepted) on public.friendships to authenticated;
create policy "see mine" on public.friendships for select to authenticated using (auth.uid() in (requester, addressee));
create policy "accept" on public.friendships for update to authenticated using (addressee = auth.uid()) with check (addressee = auth.uid());
create policy "remove mine" on public.friendships for delete to authenticated using (auth.uid() in (requester, addressee));

create function public.send_request(friend text) returns void language plpgsql security definer set search_path = '' as $$
declare fid uuid;
begin
  select id into fid from public.profiles where username = lower(friend);
  if fid is null then raise exception 'No user with that username'; end if;
  if fid = auth.uid() then raise exception 'That is your own username'; end if;
  update public.friendships set accepted = true where requester = fid and addressee = auth.uid();
  if not found then
    insert into public.friendships (requester, addressee) values (auth.uid(), fid) on conflict do nothing;
  end if;
end $$;

-- group owners can now add only accepted friends
create or replace function public.add_member(gid uuid, friend text) returns void language plpgsql security definer set search_path = '' as $$
declare fid uuid;
begin
  if not exists (select 1 from public.groups where id = gid and owner = auth.uid()) then
    raise exception 'Only the group owner can add people';
  end if;
  select p.id into fid from public.profiles p join public.friendships f
    on f.accepted and ((f.requester = p.id and f.addressee = auth.uid()) or (f.addressee = p.id and f.requester = auth.uid()))
    where p.username = lower(friend);
  if fid is null then raise exception 'Add them as a friend first'; end if;
  insert into public.group_members values (gid, fid) on conflict do nothing;
end $$;

revoke execute on function public.send_request(text) from public, anon;
grant execute on function public.send_request(text) to authenticated;
alter publication supabase_realtime add table public.friendships;
