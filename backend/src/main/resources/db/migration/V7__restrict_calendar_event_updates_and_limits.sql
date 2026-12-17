ALTER TABLE public.calendar_events
    ADD CONSTRAINT calendar_events_title_length_check
        CHECK (char_length(title) <= 100) NOT VALID,
    ADD CONSTRAINT calendar_events_notes_length_check
        CHECK (notes IS NULL OR char_length(notes) <= 500) NOT VALID;

DROP POLICY calendar_events_owner_admin_update ON public.calendar_events;
CREATE POLICY calendar_events_owner_admin_update
    ON public.calendar_events
    FOR UPDATE
    TO authenticated
    USING (auth.jwt() -> 'app_metadata' ->> 'role' = 'admin')
    WITH CHECK (auth.jwt() -> 'app_metadata' ->> 'role' = 'admin');
