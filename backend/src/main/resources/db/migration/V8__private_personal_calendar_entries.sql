DROP POLICY calendar_events_read ON public.calendar_events;
CREATE POLICY calendar_events_read
    ON public.calendar_events
    FOR SELECT
    TO anon, authenticated
    USING (
        category <> 'personal'
        OR auth.uid() = created_by
    );

DROP POLICY calendar_events_admin_insert ON public.calendar_events;
CREATE POLICY calendar_events_owner_admin_insert
    ON public.calendar_events
    FOR INSERT
    TO authenticated
    WITH CHECK (
        auth.uid() = created_by
        AND (
            category = 'personal'
            OR auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
        )
    );

DROP POLICY calendar_events_owner_admin_update ON public.calendar_events;
CREATE POLICY calendar_events_owner_admin_update
    ON public.calendar_events
    FOR UPDATE
    TO authenticated
    USING (
        (category = 'personal' AND auth.uid() = created_by)
        OR (
            category <> 'personal'
            AND auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
        )
    )
    WITH CHECK (
        (category = 'personal' AND auth.uid() = created_by)
        OR (
            category <> 'personal'
            AND auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
        )
    );
