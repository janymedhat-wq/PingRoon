alter table public.messages add column file_path text, add column file_name text;
alter table public.messages drop constraint messages_body_check;
alter table public.messages add constraint messages_body_check check (char_length(body) <= 2000 and (char_length(body) > 0 or file_path is not null));
alter table public.messages add constraint file_in_group check (file_path is null or starts_with(file_path, group_id::text || '/'));
grant insert (file_path, file_name) on public.messages to authenticated;

insert into storage.buckets (id, name, public, file_size_limit) values ('attachments', 'attachments', false, 10485760);
create policy "members read files" on storage.objects for select to authenticated using (
  bucket_id = 'attachments' and exists (select 1 from public.group_members m where m.user_id = auth.uid() and m.group_id::text = (storage.foldername(name))[1]));
create policy "members add files" on storage.objects for insert to authenticated with check (
  bucket_id = 'attachments' and exists (select 1 from public.group_members m where m.user_id = auth.uid() and m.group_id::text = (storage.foldername(name))[1]));
