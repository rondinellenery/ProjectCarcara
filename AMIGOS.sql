begin;
create table if not exists public.carcara_cards(
 id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 nick text not null check (length(trim(nick)) between 2 and 32),
 stage text not null check(stage in ('Iniciante','Intermediário','Avançado')),
 skill text not null check(length(skill)<=80));
create unique index if not exists carcara_nick on public.carcara_cards(lower(trim(nick)));
create table if not exists public.carcara_friends(
 sender uuid default auth.uid() references public.carcara_cards(id) on delete cascade,
 recipient uuid references public.carcara_cards(id) on delete cascade,
 accepted boolean not null default false,
 primary key(sender,recipient),check(sender<>recipient));
create unique index if not exists carcara_pair on public.carcara_friends(least(sender,recipient),greatest(sender,recipient));
alter table public.carcara_cards enable row level security;
alter table public.carcara_friends enable row level security;
revoke all on public.carcara_cards, public.carcara_friends from public,anon,authenticated;
grant select,insert,update,delete on public.carcara_cards to authenticated;
grant select,insert,delete,update(accepted) on public.carcara_friends to authenticated;
drop policy if exists directory on public.carcara_cards;
create policy directory on public.carcara_cards for select to authenticated using(true);
drop policy if exists self_card on public.carcara_cards;
create policy self_card on public.carcara_cards for all to authenticated using(id=auth.uid()) with check(id=auth.uid());
drop policy if exists participants on public.carcara_friends;
create policy participants on public.carcara_friends for select to authenticated using(auth.uid() in(sender,recipient));
drop policy if exists invite on public.carcara_friends;
create policy invite on public.carcara_friends for insert to authenticated with check(sender=auth.uid() and not accepted);
drop policy if exists answer on public.carcara_friends;
create policy answer on public.carcara_friends for update to authenticated using(recipient=auth.uid() and not accepted) with check(recipient=auth.uid() and accepted);
drop policy if exists withdraw on public.carcara_friends;
create policy withdraw on public.carcara_friends for delete to authenticated using(auth.uid() in(sender,recipient));
commit;
