-- PAPERS.LK follow-up migration
-- Run this AFTER the first database/security SQL script.
-- It exposes a safe admin-check RPC to signed-in users and allows public
-- visitors to create short-lived signed URLs for PUBLISHED PDFs only.

BEGIN;

-- A browser can call this function to check whether the current session
-- belongs to the manually approved admin account. It never returns user data.
CREATE OR REPLACE FUNCTION public.is_papers_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.is_admin();
$$;

REVOKE ALL ON FUNCTION public.is_papers_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_papers_admin() TO authenticated;

-- A private bucket requires an RLS-checked signed URL for public downloads.
-- 'object.sign' is required when the browser calls createSignedUrl().
DROP POLICY IF EXISTS "Public download published PDFs" ON storage.objects;

CREATE POLICY "Public download published PDFs"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (
  bucket_id = 'resource-pdfs'
  AND storage.allow_any_operation(
    ARRAY['object.get_authenticated', 'object.sign']
  )
  AND EXISTS (
    SELECT 1
    FROM public.resources AS r
    WHERE r.file_path = storage.objects.name
      AND r.is_published = TRUE
  )
);

COMMIT;
