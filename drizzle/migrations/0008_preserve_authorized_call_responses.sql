DROP POLICY "update own authorized calls" ON public.chat_messages;
CREATE POLICY "respond authorized calls" ON public.chat_messages FOR UPDATE TO authenticated USING (call_type IS NOT NULL AND public.can_access_chat(context,scope_id)) WITH CHECK (call_type IS NOT NULL AND public.can_access_chat(context,scope_id));
CREATE FUNCTION public.guard_chat_call_update() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN
 IF auth.uid() IS NULL THEN RETURN NEW; END IF;
 IF (to_jsonb(NEW)-'call_status'-'call_duration_sec') IS DISTINCT FROM (to_jsonb(OLD)-'call_status'-'call_duration_sec') THEN RAISE EXCEPTION 'only call state may be updated'; END IF;
 IF NOT ((OLD.call_status='request' AND ((OLD.sender_login_id=public.current_login_id() AND NEW.call_status='cancelled') OR (OLD.sender_login_id<>public.current_login_id() AND NEW.call_status IN ('accepted','rejected')))) OR (OLD.call_status='accepted' AND NEW.call_status='ended')) THEN RAISE EXCEPTION 'invalid call transition'; END IF;
 IF NEW.call_duration_sec IS NOT NULL AND NEW.call_duration_sec<0 THEN RAISE EXCEPTION 'invalid call duration'; END IF;
 RETURN NEW;
 END $$;
REVOKE ALL ON FUNCTION public.guard_chat_call_update() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guard_chat_call_update BEFORE UPDATE ON public.chat_messages FOR EACH ROW EXECUTE FUNCTION public.guard_chat_call_update();