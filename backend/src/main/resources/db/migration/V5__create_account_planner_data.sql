CREATE TABLE public.account_planner_data (
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    data_type text NOT NULL CHECK (data_type IN ('weekly_schedule', 'calendar_entries')),
    data jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(data) = 'array'),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, data_type)
);

ALTER TABLE public.account_planner_data ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.account_planner_data FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.account_planner_data TO authenticated;

CREATE POLICY account_planner_data_owner_access
    ON public.account_planner_data
    FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
