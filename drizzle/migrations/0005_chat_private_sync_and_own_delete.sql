CREATE OR REPLACE FUNCTION public.can_access_chat(p_context text, p_scope uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT public.current_login_id() IS NOT NULL AND (
 public.is_app_owner() OR
 (p_context = 'dm' AND EXISTS (SELECT 1 FROM public.friend_requests r LEFT JOIN public.friend_posts p ON p.id = r.post_id WHERE r.status = 'accepted' AND COALESCE(r.conversation_scope_id, r.post_id, r.id) = p_scope AND (r.applicant_login_id = public.current_login_id() OR COALESCE(r.target_login_id, p.author_login_id) = public.current_login_id()))) OR
 (p_context = 'community' AND EXISTS (SELECT 1 FROM public.community_chat_rooms r JOIN public.communities c ON c.id = r.community_id WHERE r.id = p_scope AND r.deleted_at IS NULL AND c.dissolved_at IS NULL AND (c.owner_login_id = public.current_login_id() OR EXISTS (SELECT 1 FROM public.community_memberships m WHERE m.community_id = c.id AND m.applicant_login_id = public.current_login_id() AND m.role IN ('owner','member'))))) OR
 (p_context = 'timeline' AND EXISTS (SELECT 1 FROM public.timeline_posts p WHERE p.id = p_scope AND (p.author_login_id = public.current_login_id() OR p.visibility = 'all' OR (p.visibility = 'friends' AND public.are_friends(p.author_login_id, public.current_login_id())) OR (p.visibility = 'communities' AND public.is_member_of_any(p.community_ids, public.current_login_id())))))
 );
$$;
REVOKE ALL ON FUNCTION public.can_access_chat(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_chat(text, uuid) TO authenticated;
GRANT DELETE ON public.chat_messages TO authenticated;
CREATE POLICY "delete own messages" ON public.chat_messages FOR DELETE TO authenticated USING (sender_login_id = public.current_login_id());
CREATE OR REPLACE FUNCTION public.can_receive_chat_topic(p_topic text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_parts text[];
BEGIN
 v_parts := string_to_array(p_topic, ':');
 IF array_length(v_parts, 1) IS DISTINCT FROM 3 OR v_parts[1] <> 'chat' OR v_parts[2] NOT IN ('dm', 'community', 'timeline') THEN RETURN false; END IF;
 RETURN public.can_access_chat(v_parts[2], v_parts[3]::uuid);
EXCEPTION WHEN invalid_text_representation THEN RETURN false;
END;
$$;
REVOKE ALL ON FUNCTION public.can_receive_chat_topic(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_receive_chat_topic(text) TO authenticated;
CREATE POLICY "chat participants receive change notices" ON realtime.messages FOR SELECT TO authenticated USING (public.can_receive_chat_topic(realtime.topic()));
CREATE OR REPLACE FUNCTION public.ring_chat_changes()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE changed record;
BEGIN
 IF TG_OP = 'INSERT' THEN
  FOR changed IN SELECT DISTINCT context, scope_id FROM new_rows LOOP
   PERFORM realtime.send('{}'::jsonb, 'changed', 'chat:' || changed.context || ':' || changed.scope_id::text, true);
  END LOOP;
 ELSIF TG_OP = 'DELETE' THEN
  FOR changed IN SELECT DISTINCT context, scope_id FROM old_rows LOOP
   PERFORM realtime.send('{}'::jsonb, 'changed', 'chat:' || changed.context || ':' || changed.scope_id::text, true);
  END LOOP;
 ELSE
  FOR changed IN SELECT context, scope_id FROM new_rows UNION SELECT context, scope_id FROM old_rows LOOP
   PERFORM realtime.send('{}'::jsonb, 'changed', 'chat:' || changed.context || ':' || changed.scope_id::text, true);
  END LOOP;
 END IF;
 RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.ring_chat_changes() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER chat_changed_insert AFTER INSERT ON public.chat_messages REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION public.ring_chat_changes();
CREATE TRIGGER chat_changed_update AFTER UPDATE ON public.chat_messages REFERENCING NEW TABLE AS new_rows OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION public.ring_chat_changes();
CREATE TRIGGER chat_changed_delete AFTER DELETE ON public.chat_messages REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION public.ring_chat_changes();