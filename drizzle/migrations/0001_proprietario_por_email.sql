create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare nick text;
begin
  nick := left(coalesce(nullif(trim(new.raw_user_meta_data->>'nickname'), ''),
                        nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
                        nullif(trim(new.raw_user_meta_data->>'name'), ''),
                        'Sobrevivente'), 40);
  if char_length(nick) < 2 then nick := 'Sobrevivente'; end if;
  insert into public.profiles (id, nickname) values (new.id, nick) on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'player') on conflict do nothing;
  if lower(new.email) = 'rondipaper@gmail.com' and new.email_confirmed_at is not null then
    insert into public.user_roles (user_id, role) values (new.id, 'owner') on conflict do nothing;
  end if;
  return new;
end $$;

create or replace function public.handle_user_confirmed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if lower(new.email) = 'rondipaper@gmail.com' and new.email_confirmed_at is not null then
    insert into public.user_roles (user_id, role) values (new.id, 'owner') on conflict do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.handle_user_confirmed() from public, anon, authenticated;
create trigger on_auth_user_confirmed after update of email_confirmed_at on auth.users
  for each row execute function public.handle_user_confirmed();