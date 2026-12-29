ALTER POLICY "Read referenced portal images" ON storage.objects
USING (
  objects.bucket_id = 'portal-images'
  AND (
    EXISTS (SELECT 1 FROM public.portal_content AS published WHERE published.image_path = objects.name)
    OR EXISTS (SELECT 1 FROM public.server_mods AS mod WHERE mod.active AND mod.image_path = objects.name)
  )
);
ALTER POLICY "Read portal images as member" ON storage.objects
USING (
  objects.bucket_id = 'portal-images'
  AND (
    (SELECT public.is_admin((SELECT auth.uid())))
    OR EXISTS (SELECT 1 FROM public.portal_content AS published WHERE published.image_path = objects.name)
    OR EXISTS (SELECT 1 FROM public.server_mods AS mod WHERE mod.active AND mod.image_path = objects.name)
  )
);
COMMENT ON POLICY "Read referenced portal images" ON storage.objects IS 'Public editorial images only: exact published reference must match the outer storage object, never the mod name. Drafts and unreferenced uploads remain private.';
COMMENT ON POLICY "Read portal images as member" ON storage.objects IS 'Members read exact published editorial references; only administrators may preview other portal images. No per-player files belong in this bucket.';