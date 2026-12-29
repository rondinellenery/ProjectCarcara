-- Regression of the exact correlated public-read predicate used by both policies.
-- Run with: duckdb < src/test/storage-access.sql
WITH portal_content(image_path) AS (
  VALUES ('images/published.png')
), server_mods(name, image_path, active) AS (
  VALUES ('images/mod.png', 'images/mod.png', true),
         ('Hidden mod', 'images/inactive.png', false)
), objects(bucket_id, name, expected) AS (
  VALUES ('portal-images', 'images/published.png', true),
         ('portal-images', 'images/mod.png', true),
         ('portal-images', 'images/private-draft.png', false),
         ('portal-images', 'images/inactive.png', false),
         ('another-bucket', 'images/published.png', false)
), results AS (
  SELECT objects.name, expected,
    objects.bucket_id = 'portal-images'
    AND (
      EXISTS (SELECT 1 FROM portal_content AS published WHERE published.image_path = objects.name)
      OR EXISTS (SELECT 1 FROM server_mods AS mod WHERE mod.active AND mod.image_path = objects.name)
    ) AS allowed
  FROM objects
)
SELECT CASE WHEN count(*) = 5 AND bool_and(allowed = expected)
  THEN 'All five storage access cases passed'
  ELSE error('Storage access regression: private or unrelated file exposed') END AS result
FROM results;