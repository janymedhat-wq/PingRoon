create index messages_group_id on public.messages (group_id, id desc);
-- rev goes up whenever a message or its reactions change
alter table public.messages add column rev integer not null default 0;
create function public.bump_rev() returns trigger language plpgsql set search_path = '' as $$
begin new.rev := old.rev + 1; return new; end $$;
create trigger message_changed before update on public.messages for each row execute function public.bump_rev();
create function public.reaction_changed() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.messages set rev = rev where id = coalesce(new.message_id, old.message_id);
  return null;
end $$;
create trigger reaction_changed after insert or delete on public.reactions for each row execute function public.reaction_changed();
