drop policy "Public can read profiles" on public.profiles;
alter policy "Signed-in can read profiles" on public.profiles
  using (id = (select auth.uid()) or (select public.is_admin((select auth.uid()))));
revoke select on public.profiles from anon;
comment on table public.profiles is 'Private survivor profiles. SELECT is limited to the profile owner or authorized portal administrators.';