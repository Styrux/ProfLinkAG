ALTER TABLE public.calendar_events
    ADD COLUMN end_date date,
    ADD COLUMN is_all_day boolean NOT NULL DEFAULT false,
    ADD COLUMN notes text;

UPDATE public.calendar_events
SET end_date = event_date
WHERE end_date IS NULL;

ALTER TABLE public.calendar_events
    ALTER COLUMN end_date SET NOT NULL,
    ALTER COLUMN start_time DROP NOT NULL,
    ALTER COLUMN end_time DROP NOT NULL,
    DROP CONSTRAINT calendar_events_category_check,
    ADD CONSTRAINT calendar_events_category_check
        CHECK (category IN ('class', 'university', 'event', 'holiday', 'exam', 'enrollment', 'personal', 'other')),
    ADD CONSTRAINT calendar_events_date_order_check
        CHECK (end_date >= event_date),
    ADD CONSTRAINT calendar_events_all_day_times_check
        CHECK (NOT (is_all_day OR end_date > event_date) OR (start_time IS NULL AND end_time IS NULL));

GRANT INSERT (category, event_date, end_date, title, is_all_day, notes, start_time, end_time, modality, created_by)
    ON TABLE public.calendar_events TO authenticated;
GRANT UPDATE (category, event_date, end_date, title, is_all_day, notes, start_time, end_time, modality)
    ON TABLE public.calendar_events TO authenticated;

DROP POLICY calendar_events_admin_delete ON public.calendar_events;
CREATE POLICY calendar_events_admin_delete
    ON public.calendar_events
    FOR DELETE
    TO authenticated
    USING (
        auth.uid() = created_by
        OR auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
    );

CREATE POLICY calendar_events_owner_admin_update
    ON public.calendar_events
    FOR UPDATE
    TO authenticated
    USING (
        auth.uid() = created_by
        OR auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
    )
    WITH CHECK (
        auth.uid() = created_by
        OR auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'
    );
