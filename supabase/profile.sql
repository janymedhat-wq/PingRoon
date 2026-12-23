alter table public.profiles
  add column bio text check (char_length(bio) <= 60),
  add column presence text not null default 'offline' check (presence in ('online', 'idle', 'offline')),
  add column last_seen timestamptz;
grant update (bio, presence) on public.profiles to authenticated;
create function public.stamp_seen() returns trigger language plpgsql set search_path = '' as $$
begin
  new.last_seen := case when new.presence = 'offline' then null else now() end;
  return new;
end $$;
create trigger seen before update of presence on public.profiles for each row execute function public.stamp_seen();
