DROP POLICY "read messages" ON public.chat_messages;
CREATE POLICY "read authorized messages" ON public.chat_messages FOR SELECT TO authenticated USING (public.can_access_chat(context, scope_id));
DROP POLICY "send as self" ON public.chat_messages;
CREATE POLICY "send authorized as self" ON public.chat_messages FOR INSERT TO authenticated WITH CHECK (sender_login_id = public.current_login_id() AND public.can_access_chat(context, scope_id));
DROP POLICY "update call status" ON public.chat_messages;
CREATE POLICY "update own authorized calls" ON public.chat_messages FOR UPDATE TO authenticated USING (sender_login_id = public.current_login_id() AND call_type IS NOT NULL AND public.can_access_chat(context,scope_id)) WITH CHECK (sender_login_id = public.current_login_id() AND call_type IS NOT NULL AND public.can_access_chat(context,scope_id));
DROP POLICY "signed-in read app media" ON storage.objects;
CREATE POLICY "read own app media" ON storage.objects FOR SELECT TO authenticated USING (bucket_id IN ('profile-images','chat-media') AND owner = auth.uid());
DROP POLICY "signed-in upload app media" ON storage.objects;
CREATE POLICY "upload own app media" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id IN ('profile-images','chat-media') AND owner = auth.uid());
CREATE TABLE public.feature_reads (user_id uuid NOT NULL, feature text NOT NULL CHECK(feature IN ('chat','community-chat','notifications','timeline')), seen_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,feature));
GRANT SELECT,INSERT,UPDATE ON public.feature_reads TO authenticated;
GRANT ALL ON public.feature_reads TO service_role;
ALTER TABLE public.feature_reads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read own feature markers" ON public.feature_reads FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE POLICY "insert own feature markers" ON public.feature_reads FOR INSERT TO authenticated WITH CHECK(user_id=auth.uid());
CREATE POLICY "update own feature markers" ON public.feature_reads FOR UPDATE TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());
CREATE FUNCTION public.feature_badges(p_open text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_login text:=public.current_login_id(); v_result jsonb;
BEGIN
 IF v_login IS NULL THEN RAISE EXCEPTION 'authentication required'; END IF;
 IF p_open IS NOT NULL THEN
  IF p_open NOT IN ('chat','community-chat','notifications','timeline') THEN RAISE EXCEPTION 'invalid feature'; END IF;
  INSERT INTO public.feature_reads(user_id,feature,seen_at) VALUES(auth.uid(),p_open,clock_timestamp()) ON CONFLICT(user_id,feature) DO UPDATE SET seen_at=excluded.seen_at;
 END IF;
 SELECT jsonb_build_object(
 'chat',(SELECT count(*) FROM public.chat_messages m WHERE m.context='dm' AND m.sender_login_id<>v_login AND public.can_access_chat(m.context,m.scope_id) AND EXISTS(SELECT 1 FROM public.friend_requests r LEFT JOIN public.friend_posts p ON p.id=r.post_id WHERE r.status='accepted' AND COALESCE(r.conversation_scope_id,r.post_id,r.id)=m.scope_id AND (r.applicant_login_id=v_login OR COALESCE(r.target_login_id,p.author_login_id)=v_login)) AND m.created_at>COALESCE((SELECT seen_at FROM public.feature_reads WHERE user_id=auth.uid() AND feature='chat'),'epoch')),
 'community-chat',(SELECT count(*) FROM public.chat_messages m JOIN public.community_chat_rooms r ON r.id=m.scope_id JOIN public.communities c ON c.id=r.community_id WHERE m.context='community' AND m.sender_login_id<>v_login AND r.deleted_at IS NULL AND c.dissolved_at IS NULL AND (c.owner_login_id=v_login OR EXISTS(SELECT 1 FROM public.community_memberships cm WHERE cm.community_id=c.id AND cm.applicant_login_id=v_login AND cm.role IN('owner','member'))) AND m.created_at>COALESCE((SELECT seen_at FROM public.feature_reads WHERE user_id=auth.uid() AND feature='community-chat'),'epoch')),
 'notifications',(SELECT count(*) FROM public.notifications n WHERE n.recipient_login_id=v_login AND NOT n.is_read AND n.created_at>COALESCE((SELECT seen_at FROM public.feature_reads WHERE user_id=auth.uid() AND feature='notifications'),'epoch')),
 'timeline',(SELECT count(*) FROM public.timeline_posts p WHERE p.author_login_id<>v_login AND public.are_friends(p.author_login_id,v_login) AND (p.visibility IN('all','friends') OR (p.visibility='communities' AND public.is_member_of_any(p.community_ids,v_login))) AND p.created_at>COALESCE((SELECT seen_at FROM public.feature_reads WHERE user_id=auth.uid() AND feature='timeline'),'epoch'))
 ) INTO v_result;
 RETURN v_result;
END $$;
REVOKE ALL ON FUNCTION public.feature_badges(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.feature_badges(text) TO authenticated;
CREATE INDEX IF NOT EXISTS chat_unread_lookup ON public.chat_messages(context,created_at);
CREATE INDEX IF NOT EXISTS timeline_unread_lookup ON public.timeline_posts(author_login_id,created_at);