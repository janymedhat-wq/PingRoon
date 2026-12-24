create table public.custom_emojis (
  group_id uuid not null references public.groups on delete cascade,
  name text not null check (name ~ '^[a-z0-9_]{2,20}$'),
  url text not null,
  primary key (group_id, name)
);
alter table public.custom_emojis enable row level security;
grant select, insert on public.custom_emojis to authenticated;
create policy "see emojis" on public.custom_emojis for select to authenticated using (public.is_member(group_id));
create policy "add emojis" on public.custom_emojis for insert to authenticated with check (public.is_member(group_id));
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('emojis', 'emojis', true, 262144, array['image/png','image/webp','image/gif']);
create policy "members upload emojis" on storage.objects for insert to authenticated with check (
  bucket_id = 'emojis' and exists (select 1 from public.group_members m where m.user_id = auth.uid() and m.group_id::text = (storage.foldername(name))[1]));
