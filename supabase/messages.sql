alter table public.messages
  add column reply_to bigint references public.messages on delete set null,
  add column edited_at timestamptz,
  add column pinned boolean not null default false;
grant insert (reply_to) on public.messages to authenticated;
grant update (body, edited_at) on public.messages to authenticated;
grant delete on public.messages to authenticated;
create policy "edit own" on public.messages for update to authenticated using (user_id = auth.uid() and public.is_member(group_id)) with check (user_id = auth.uid());
create policy "delete own" on public.messages for delete to authenticated using (user_id = auth.uid() and public.is_member(group_id));

create function public.toggle_pin(mid bigint) returns void language sql security definer set search_path = '' as $$
  update public.messages set pinned = not pinned where id = mid and public.is_member(group_id)
$$;
revoke execute on function public.toggle_pin(bigint) from public, anon;
grant execute on function public.toggle_pin(bigint) to authenticated;

create table public.reactions (
  message_id bigint references public.messages on delete cascade,
  user_id uuid default auth.uid() references auth.users on delete cascade,
  emoji text check (char_length(emoji) <= 8),
  primary key (message_id, user_id, emoji)
);
alter table public.reactions enable row level security;
grant select, insert, delete on public.reactions to authenticated;
create policy "see reactions" on public.reactions for select to authenticated using (exists (select 1 from public.messages m where m.id = message_id));
create policy "add reaction" on public.reactions for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from public.messages m where m.id = message_id));
create policy "remove reaction" on public.reactions for delete to authenticated using (user_id = auth.uid());

create policy "delete own files" on storage.objects for delete to authenticated using (bucket_id = 'attachments' and owner_id = auth.uid()::text);

-- private live channel for typing and message changes
create policy "members listen" on realtime.messages for select to authenticated using (
  exists (select 1 from public.group_members m where m.user_id = auth.uid() and 'live:' || m.group_id = realtime.topic()));
create policy "members send" on realtime.messages for insert to authenticated with check (
  exists (select 1 from public.group_members m where m.user_id = auth.uid() and 'live:' || m.group_id = realtime.topic()));
