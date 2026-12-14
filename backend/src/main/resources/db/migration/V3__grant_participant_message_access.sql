ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.messages FROM anon, authenticated;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT ON TABLE public.messages TO authenticated;
GRANT UPDATE (read_at) ON TABLE public.messages TO authenticated;

DO $migration$
DECLARE
    message_id_sequence text;
BEGIN
    message_id_sequence := pg_get_serial_sequence('public.messages', 'id');
    IF message_id_sequence IS NOT NULL THEN
        EXECUTE format(
            'GRANT USAGE, SELECT ON SEQUENCE %s TO authenticated',
            message_id_sequence
        );
    END IF;
END
$migration$;

DROP POLICY IF EXISTS proflink_messages_select_participants ON public.messages;
CREATE POLICY proflink_messages_select_participants
    ON public.messages
    AS PERMISSIVE
    FOR SELECT
    TO authenticated
    USING (auth.uid() = sender_id OR auth.uid() = recipient_id);

DROP POLICY IF EXISTS proflink_messages_select_guard ON public.messages;
CREATE POLICY proflink_messages_select_guard
    ON public.messages
    AS RESTRICTIVE
    FOR SELECT
    TO authenticated
    USING (auth.uid() = sender_id OR auth.uid() = recipient_id);

DROP POLICY IF EXISTS proflink_messages_insert_sender ON public.messages;
CREATE POLICY proflink_messages_insert_sender
    ON public.messages
    AS PERMISSIVE
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = sender_id AND auth.uid() <> recipient_id);

DROP POLICY IF EXISTS proflink_messages_insert_guard ON public.messages;
CREATE POLICY proflink_messages_insert_guard
    ON public.messages
    AS RESTRICTIVE
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = sender_id AND auth.uid() <> recipient_id);

DROP POLICY IF EXISTS proflink_messages_update_recipient ON public.messages;
CREATE POLICY proflink_messages_update_recipient
    ON public.messages
    AS PERMISSIVE
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = recipient_id)
    WITH CHECK (auth.uid() = recipient_id);

DROP POLICY IF EXISTS proflink_messages_update_guard ON public.messages;
CREATE POLICY proflink_messages_update_guard
    ON public.messages
    AS RESTRICTIVE
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = recipient_id)
    WITH CHECK (auth.uid() = recipient_id);
