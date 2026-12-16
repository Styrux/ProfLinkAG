CREATE TABLE public.calendar_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    category text NOT NULL CHECK (category IN ('class', 'university')),
    event_date date NOT NULL,
    title text NOT NULL CHECK (btrim(title) <> ''),
    start_time time NOT NULL,
    end_time time NOT NULL CHECK (end_time > start_time),
    modality text CHECK (modality IN ('in-person', 'online')),
    created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX calendar_events_event_date_start_time_idx
    ON public.calendar_events (event_date, start_time);

ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.calendar_events FROM anon, authenticated;
GRANT SELECT ON TABLE public.calendar_events TO anon, authenticated;
GRANT INSERT (category, event_date, title, start_time, end_time, modality, created_by)
    ON TABLE public.calendar_events TO authenticated;
GRANT DELETE ON TABLE public.calendar_events TO authenticated;

CREATE POLICY calendar_events_read
    ON public.calendar_events
    FOR SELECT
    TO anon, authenticated
    USING (true);

CREATE POLICY calendar_events_admin_insert
    ON public.calendar_events
    FOR INSERT
    TO authenticated
    WITH CHECK (
        auth.uid() = created_by
        AND auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
    );

CREATE POLICY calendar_events_admin_delete
    ON public.calendar_events
    FOR DELETE
    TO authenticated
    USING (auth.jwt() -> 'app_metadata' ->> 'role' = 'admin');

DO $migration$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
       AND NOT EXISTS (
           SELECT 1
           FROM pg_publication_tables
           WHERE pubname = 'supabase_realtime'
             AND schemaname = 'public'
             AND tablename = 'calendar_events'
       ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.calendar_events;
    END IF;
END
$migration$;
