create table public.calls (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.groups on delete cascade,
  caller uuid not null default auth.uid() references public.profiles on delete cascade,
  video boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.calls enable row level security;
grant select on public.calls to authenticated;
grant insert (group_id, video) on public.calls to authenticated;
create policy "see calls" on public.calls for select to authenticated using (public.is_member(group_id));
create policy "start calls" on public.calls for insert to authenticated with check (caller = auth.uid() and public.is_member(group_id));
alter publication supabase_realtime add table public.calls;
