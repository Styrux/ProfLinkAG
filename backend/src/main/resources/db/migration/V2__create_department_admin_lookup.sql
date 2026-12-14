CREATE OR REPLACE FUNCTION public.get_department_admins()
RETURNS TABLE (id uuid, student_id text, department text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
    SELECT profile.id, profile.student_id, account.raw_app_meta_data ->> 'department'
    FROM auth.users AS account
    JOIN public.profiles AS profile ON profile.id = account.id
    WHERE account.raw_app_meta_data ->> 'role' = 'admin'
      AND NULLIF(BTRIM(account.raw_app_meta_data ->> 'department'), '') IS NOT NULL;
$function$;

REVOKE ALL ON FUNCTION public.get_department_admins() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_department_admins() TO authenticated;
