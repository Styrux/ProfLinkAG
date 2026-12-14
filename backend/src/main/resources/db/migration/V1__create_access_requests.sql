CREATE TABLE public.access_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL CHECK (btrim(name) <> ''),
    program text NOT NULL CHECK (btrim(program) <> ''),
    section text NOT NULL CHECK (btrim(section) <> ''),
    email text NOT NULL CHECK (btrim(email) <> ''),
    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.access_requests ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.access_requests FROM anon, authenticated;
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT INSERT (name, program, section, email)
    ON TABLE public.access_requests TO anon, authenticated;

CREATE POLICY access_requests_submit
    ON public.access_requests
    FOR INSERT
    TO anon, authenticated
    WITH CHECK (
        btrim(name) <> ''
        AND btrim(program) <> ''
        AND btrim(section) <> ''
        AND btrim(email) <> ''
        AND status = 'pending'
    );
