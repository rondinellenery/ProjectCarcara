create type public.app_role as enum ('owner','admin','moderator','organizer','player');

-- profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null default 'Sobrevivente' check (char_length(nickname) between 2 and 40),
  character_name text check (character_name is null or char_length(character_name) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.profiles to anon;
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Public can read profiles" on public.profiles for select to anon using (true);
create policy "Signed-in can read profiles" on public.profiles for select to authenticated using (true);
create policy "Users update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select, insert, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
create or replace function public.is_admin(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('owner','admin'))
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
revoke execute on function public.is_admin(uuid) from public, anon;
grant execute on function public.is_admin(uuid) to authenticated, service_role;

create policy "Read own roles or admin reads all" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin((select auth.uid()))));
create policy "Owner grants roles" on public.user_roles for insert to authenticated
  with check (role <> 'owner' and (select public.has_role((select auth.uid()), 'owner')));
create policy "Owner removes roles" on public.user_roles for delete to authenticated
  using (role <> 'owner' and (select public.has_role((select auth.uid()), 'owner')));

-- server settings (single row)
create table public.server_settings (
  id boolean primary key default true check (id),
  server_name text not null default 'Rondi42',
  game text not null default 'Project Zomboid',
  build text not null default 'Build 42',
  max_players integer not null default 30 check (max_players between 1 and 500),
  server_address text,
  steam_port integer not null default 52500,
  udp_port integer not null default 52501,
  opening_time time not null default '07:00',
  closing_time time not null default '00:00',
  timezone text not null default 'America/Fortaleza',
  discord_url text,
  alert_active boolean not null default false,
  alert_message text,
  updated_at timestamptz not null default now()
);
grant select on public.server_settings to anon;
grant select, update on public.server_settings to authenticated;
grant all on public.server_settings to service_role;
alter table public.server_settings enable row level security;
create policy "Public reads settings" on public.server_settings for select to anon using (true);
create policy "Signed-in reads settings" on public.server_settings for select to authenticated using (true);
create policy "Admins update settings" on public.server_settings for update to authenticated
  using ((select public.is_admin((select auth.uid())))) with check ((select public.is_admin((select auth.uid()))));
insert into public.server_settings (id) values (true);

-- mods
create table public.server_mods (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  workshop_id text not null check (workshop_id ~ '^[0-9]{1,20}$'),
  description text not null default '',
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.server_mods to anon;
grant select, insert, update, delete on public.server_mods to authenticated;
grant all on public.server_mods to service_role;
alter table public.server_mods enable row level security;
create policy "Public reads mods" on public.server_mods for select to anon using (true);
create policy "Signed-in reads mods" on public.server_mods for select to authenticated using (true);
create policy "Admins insert mods" on public.server_mods for insert to authenticated with check ((select public.is_admin((select auth.uid()))));
create policy "Admins update mods" on public.server_mods for update to authenticated
  using ((select public.is_admin((select auth.uid())))) with check ((select public.is_admin((select auth.uid()))));
create policy "Admins delete mods" on public.server_mods for delete to authenticated using ((select public.is_admin((select auth.uid()))));
insert into public.server_mods (name, workshop_id, description, sort_order) values
  ('Better Sorting', '2313387159', 'Reorganiza as categorias dos itens para deixar o inventário mais fácil de entender.', 1),
  ('Has Been Read', '2544353492', 'Mostra quais livros e revistas o seu personagem já leu.', 2),
  ('Proximity Inventory', '2847184718', 'Reúne em uma única lista os itens dos recipientes próximos.', 3);

-- news
create table public.news (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 3 and 140),
  category text not null default 'Novidades' check (category in ('Atualizações','Novidades','Regras','Mods','Manutenções','Eventos','Promoções','Urgente','Tutoriais')),
  excerpt text not null default '' check (char_length(excerpt) <= 300),
  body text not null default '',
  pinned boolean not null default false,
  published boolean not null default false,
  author_id uuid,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index news_published_idx on public.news (published, pinned desc, published_at desc);
grant select on public.news to anon;
grant select, insert, update, delete on public.news to authenticated;
grant all on public.news to service_role;
alter table public.news enable row level security;
create policy "Public reads published news" on public.news for select to anon using (published);
create policy "Signed-in reads published, admins all" on public.news for select to authenticated
  using (published or (select public.is_admin((select auth.uid()))));
create policy "Admins insert news" on public.news for insert to authenticated with check ((select public.is_admin((select auth.uid()))));
create policy "Admins update news" on public.news for update to authenticated
  using ((select public.is_admin((select auth.uid())))) with check ((select public.is_admin((select auth.uid()))));
create policy "Admins delete news" on public.news for delete to authenticated using ((select public.is_admin((select auth.uid()))));

-- maintenances
create table public.maintenances (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 140),
  reason text not null default '',
  kind text not null default 'programada' check (kind in ('programada','emergencial')),
  starts_at timestamptz not null,
  expected_return_at timestamptz,
  responsible text not null default '',
  status text not null default 'agendada' check (status in ('agendada','em_andamento','concluida','cancelada')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index maintenances_status_idx on public.maintenances (status, starts_at);
grant select on public.maintenances to anon;
grant select, insert, update, delete on public.maintenances to authenticated;
grant all on public.maintenances to service_role;
alter table public.maintenances enable row level security;
create policy "Public reads maintenances" on public.maintenances for select to anon using (true);
create policy "Signed-in reads maintenances" on public.maintenances for select to authenticated using (true);
create policy "Admins insert maintenances" on public.maintenances for insert to authenticated with check ((select public.is_admin((select auth.uid()))));
create policy "Admins update maintenances" on public.maintenances for update to authenticated
  using ((select public.is_admin((select auth.uid())))) with check ((select public.is_admin((select auth.uid()))));
create policy "Admins delete maintenances" on public.maintenances for delete to authenticated using ((select public.is_admin((select auth.uid()))));

-- audit
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  summary text,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
grant select on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;
alter table public.audit_logs enable row level security;
create policy "Admins read audit" on public.audit_logs for select to authenticated using ((select public.is_admin((select auth.uid()))));

create or replace function public.log_audit() returns trigger
language plpgsql security definer set search_path = public as $$
declare rec jsonb;
begin
  if TG_OP = 'DELETE' then rec := to_jsonb(OLD); else rec := to_jsonb(NEW); end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, summary)
  values (auth.uid(), TG_OP, TG_TABLE_NAME, coalesce(rec->>'id', rec->>'user_id'),
          coalesce(rec->>'title', rec->>'name', rec->>'role', rec->>'server_name'));
  return null;
end $$;
revoke execute on function public.log_audit() from public, anon, authenticated;

create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger settings_updated before update on public.server_settings for each row execute function public.set_updated_at();
create trigger mods_updated before update on public.server_mods for each row execute function public.set_updated_at();
create trigger news_updated before update on public.news for each row execute function public.set_updated_at();
create trigger maint_updated before update on public.maintenances for each row execute function public.set_updated_at();

create trigger settings_audit after update on public.server_settings for each row execute function public.log_audit();
create trigger mods_audit after insert or update or delete on public.server_mods for each row execute function public.log_audit();
create trigger news_audit after insert or update or delete on public.news for each row execute function public.log_audit();
create trigger maint_audit after insert or update or delete on public.maintenances for each row execute function public.log_audit();
create trigger roles_audit after insert or delete on public.user_roles for each row execute function public.log_audit();

-- signup: profile + player role; first account becomes owner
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
  if not exists (select 1 from public.user_roles where role = 'owner') then
    insert into public.user_roles (user_id, role) values (new.id, 'owner') on conflict do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();