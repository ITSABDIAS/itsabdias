ALTER TABLE public.direct_messages ADD COLUMN kind text NOT NULL DEFAULT 'text';
ALTER TABLE public.direct_messages ADD CONSTRAINT direct_messages_kind_check CHECK (
  kind = 'text'
  OR (kind = 'gif' AND content ~ '^https://(media[0-9]*\.giphy\.com|i\.giphy\.com|media[0-9]*\.tenor\.com|c\.tenor\.com)/[^\s]+$' AND length(content) <= 500)
  OR (kind = 'sticker' AND content ~ '^[a-z0-9-]{1,40}$')
);
ALTER TABLE public.conversations ADD COLUMN user1_cleared_at timestamptz;
ALTER TABLE public.conversations ADD COLUMN user2_cleared_at timestamptz;

GRANT DELETE ON public.direct_messages TO authenticated;
CREATE POLICY dm_delete_sender ON public.direct_messages FOR DELETE TO authenticated USING ((select auth.uid()) = sender_id);

CREATE OR REPLACE FUNCTION public.clear_conversation(_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'No autorizado'; END IF;
  UPDATE public.conversations SET
    user1_cleared_at = CASE WHEN user1_id = auth.uid() THEN now() ELSE user1_cleared_at END,
    user2_cleared_at = CASE WHEN user2_id = auth.uid() THEN now() ELSE user2_cleared_at END
  WHERE id = _id AND (user1_id = auth.uid() OR user2_id = auth.uid());
  IF NOT FOUND THEN RAISE EXCEPTION 'Chat no encontrado'; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.clear_conversation(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.clear_conversation(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.after_dm_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  sender_name text;
  preview text := CASE NEW.kind WHEN 'gif' THEN '🎞️ GIF' WHEN 'sticker' THEN '✨ Sticker' ELSE left(NEW.content, 120) END;
BEGIN
  UPDATE public.conversations SET last_message_at = NEW.created_at, last_message_preview = preview WHERE id = NEW.conversation_id;
  SELECT username INTO sender_name FROM public.profiles WHERE id = NEW.sender_id;
  INSERT INTO public.notifications (user_id, type, title, body, link)
  VALUES (NEW.recipient_id, 'message', 'Nuevo mensaje', COALESCE(sender_name, 'Alguien') || ': ' || left(preview, 80), '/messages');
  RETURN NEW;
END;
$function$;