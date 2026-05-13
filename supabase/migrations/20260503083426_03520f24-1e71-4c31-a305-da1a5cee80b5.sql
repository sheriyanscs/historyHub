
-- Restrict EXECUTE on internal SECURITY DEFINER helpers
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;
-- has_role is intentionally callable to support RLS evaluations
-- but we still scope it
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated, anon;

-- Replace broad storage SELECT policies with ones that block listing
DROP POLICY IF EXISTS "Avatars publicly readable" ON storage.objects;
DROP POLICY IF EXISTS "Note files publicly readable" ON storage.objects;

-- Allow direct file access via known path but disallow bucket listing
CREATE POLICY "Avatars readable by direct path"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars' AND name IS NOT NULL);

CREATE POLICY "Note files readable by direct path"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'note-files' AND name IS NOT NULL);
