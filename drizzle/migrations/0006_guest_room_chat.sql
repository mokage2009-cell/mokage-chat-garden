CREATE TABLE public.guest_sessions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), token_hash text UNIQUE NOT NULL, display_name text NOT NULL DEFAULT '', age integer, avatar_path text, header_path text, created_at timestamptz NOT NULL DEFAULT now(), last_seen timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.guest_sessions TO service_role;
ALTER TABLE public.guest_sessions ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.guest_rooms (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES public.guest_sessions(id), name text NOT NULL CHECK(char_length(name) BETWEEN 1 AND 30), description text NOT NULL DEFAULT '', password_hash text, capacity integer CHECK(capacity>=1), allowed text[] NOT NULL DEFAULT ARRAY['text','image','video','url'], created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.guest_rooms TO service_role;
ALTER TABLE public.guest_rooms ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.guest_members (room_id uuid REFERENCES public.guest_rooms(id) ON DELETE CASCADE, guest_id uuid REFERENCES public.guest_sessions(id), active boolean NOT NULL DEFAULT true, last_seen timestamptz NOT NULL DEFAULT now(), banned_until timestamptz, PRIMARY KEY(room_id,guest_id));
GRANT ALL ON public.guest_members TO service_role;
ALTER TABLE public.guest_members ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.guest_uploads (path text PRIMARY KEY, guest_id uuid NOT NULL REFERENCES public.guest_sessions(id), room_id uuid REFERENCES public.guest_rooms(id), kind text NOT NULL, mime text NOT NULL, size_bytes bigint NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.guest_uploads TO service_role;
ALTER TABLE public.guest_uploads ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.guest_messages (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, room_id uuid NOT NULL REFERENCES public.guest_rooms(id), guest_id uuid NOT NULL REFERENCES public.guest_sessions(id), body text NOT NULL DEFAULT '', media jsonb NOT NULL DEFAULT '[]', created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.guest_messages TO service_role;
GRANT USAGE,SELECT ON SEQUENCE public.guest_messages_id_seq TO service_role;
ALTER TABLE public.guest_messages ENABLE ROW LEVEL SECURITY;
CREATE INDEX guest_message_history ON public.guest_messages(room_id,id DESC);
CREATE INDEX guest_message_flood ON public.guest_messages(room_id,guest_id,created_at DESC);
CREATE INDEX guest_member_presence ON public.guest_members(room_id,last_seen) WHERE active;
CREATE INDEX guest_room_recent ON public.guest_rooms(created_at DESC,id);

CREATE FUNCTION public.guest_room_public(p_id uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('id',r.id,'name',r.name,'description',r.description,'locked',r.password_hash IS NOT NULL,'capacity',r.capacity,'allowed',r.allowed,'createdAt',r.created_at,
 'count',(SELECT count(*) FROM public.guest_members m WHERE m.room_id=r.id AND m.active AND m.last_seen>now()-interval '90 seconds'),
 'participants',COALESCE((SELECT jsonb_agg(t.person) FROM (SELECT jsonb_build_object('id',s.id,'name',s.display_name,'avatar',s.avatar_path) person FROM public.guest_members m JOIN public.guest_sessions s ON s.id=m.guest_id WHERE m.room_id=r.id AND m.active AND m.last_seen>now()-interval '90 seconds' ORDER BY m.last_seen DESC,s.id LIMIT 5) t),'[]'::jsonb)) FROM public.guest_rooms r WHERE r.id=p_id;
$$;
REVOKE ALL ON FUNCTION public.guest_room_public(uuid) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.guest_chat(p_token text,p_action text,p_payload jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE g public.guest_sessions; r public.guest_rooms; m public.guest_members; rid uuid; h text; v_name text; v_allowed text[]; v_body text; v_media jsonb; v_count integer; v_total integer; v_page integer; v_size integer; v_rows jsonb; v_result jsonb:='[]'; v_cursor bigint; v_item jsonb; v_path text; v_kind text; v_mime text; v_bytes bigint; v_ids uuid[];
BEGIN
 IF p_token IS NULL OR p_token !~ '^[a-f0-9]{64}$' THEN RETURN jsonb_build_object('error','接続情報が無効です'); END IF;
 h:=encode(extensions.digest(p_token,'sha256'),'hex');
 IF p_action='init' THEN INSERT INTO public.guest_sessions(token_hash) VALUES(h) ON CONFLICT(token_hash) DO NOTHING; END IF;
 SELECT * INTO g FROM public.guest_sessions WHERE token_hash=h FOR UPDATE;
 IF g.id IS NULL THEN RETURN jsonb_build_object('error','接続を更新してください'); END IF;
 UPDATE public.guest_sessions SET last_seen=now() WHERE id=g.id;
 IF p_action='init' THEN RETURN jsonb_build_object('id',g.id,'name',g.display_name,'age',g.age,'avatar',g.avatar_path,'header',g.header_path); END IF;
 IF p_action='profile' THEN
  v_name:=btrim(COALESCE(p_payload->>'name',''));
  IF char_length(v_name)<1 THEN RETURN jsonb_build_object('error','名前を入力してください'); END IF;
  IF p_payload->>'age' IS NOT NULL AND ((p_payload->>'age')::integer<0 OR (p_payload->>'age')::integer>150) THEN RETURN jsonb_build_object('error','年齢を確認してください'); END IF;
  FOREACH v_path IN ARRAY ARRAY[p_payload->>'avatar',p_payload->>'header'] LOOP
   IF v_path IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.guest_uploads u WHERE u.path=v_path AND u.guest_id=g.id AND u.room_id IS NULL AND u.kind='image') THEN RETURN jsonb_build_object('error','画像を確認してください'); END IF;
  END LOOP;
  UPDATE public.guest_sessions SET display_name=v_name,age=(p_payload->>'age')::integer,avatar_path=p_payload->>'avatar',header_path=p_payload->>'header' WHERE id=g.id;
  RETURN jsonb_build_object('ok',true);
 END IF;
 IF p_action='list' THEN
  v_page:=greatest(1,COALESCE((p_payload->>'page')::integer,1)); v_size:=10;
  SELECT array_agg(x.id ORDER BY x.created_at DESC,x.id) INTO v_ids FROM public.guest_rooms x WHERE position(lower(COALESCE(p_payload->>'search','')) in lower(x.name))>0
   AND (NOT COALESCE((p_payload->>'unlocked')::boolean,false) OR x.password_hash IS NULL)
   AND (NOT COALESCE((p_payload->>'online')::boolean,false) OR EXISTS(SELECT 1 FROM public.guest_members a WHERE a.room_id=x.id AND a.active AND a.last_seen>now()-interval '90 seconds'))
   AND (NOT COALESCE((p_payload->>'image')::boolean,false) OR 'image'=ANY(x.allowed))
   AND (NOT COALESCE((p_payload->>'video')::boolean,false) OR 'video'=ANY(x.allowed))
   AND (NOT COALESCE((p_payload->>'url')::boolean,false) OR 'url'=ANY(x.allowed));
  v_total:=COALESCE(cardinality(v_ids),0); v_page:=least(v_page,greatest(1,ceil(v_total::numeric/v_size)::integer));
  SELECT COALESCE(jsonb_agg(public.guest_room_public(t.id)),'[]') INTO v_rows FROM unnest(v_ids[(v_page-1)*v_size+1:v_page*v_size]) t(id);
  RETURN jsonb_build_object('rooms',v_rows,'total',v_total,'page',v_page);
 END IF;
 IF g.display_name='' THEN RETURN jsonb_build_object('error','先に名前を設定してください'); END IF;
 IF p_action='create' THEN
  v_name:=btrim(COALESCE(p_payload->>'name',''));
  IF char_length(v_name) NOT BETWEEN 1 AND 30 THEN RETURN jsonb_build_object('error','部屋名は1〜30文字で入力してください'); END IF;
  SELECT ARRAY(SELECT jsonb_array_elements_text(p_payload->'allowed')) INTO v_allowed;
  IF cardinality(v_allowed)=0 OR NOT v_allowed <@ ARRAY['text','image','video','url'] THEN RETURN jsonb_build_object('error','送信できる種類を選んでください'); END IF;
  IF p_payload->>'capacity' IS NOT NULL AND (p_payload->>'capacity')::integer<1 THEN RETURN jsonb_build_object('error','人数は1人以上にしてください'); END IF;
  IF octet_length(COALESCE(p_payload->>'password',''))>72 THEN RETURN jsonb_build_object('error','参加パスワードは72バイト以内で入力してください'); END IF;
  IF (SELECT count(*) FROM public.guest_rooms WHERE owner_id=g.id AND created_at>now()-interval '10 minutes')>=5 THEN RETURN jsonb_build_object('error','部屋の作成は少し待ってからお試しください'); END IF;
  INSERT INTO public.guest_rooms(owner_id,name,description,password_hash,capacity,allowed) VALUES(g.id,v_name,COALESCE(p_payload->>'description',''),CASE WHEN COALESCE(p_payload->>'password','')='' THEN NULL ELSE extensions.crypt(p_payload->>'password',extensions.gen_salt('bf')) END,(p_payload->>'capacity')::integer,v_allowed) RETURNING * INTO r;
  INSERT INTO public.guest_members(room_id,guest_id) VALUES(r.id,g.id);
  RETURN public.guest_room_public(r.id);
 END IF;
 IF p_action='sync' THEN
  FOR m IN SELECT * FROM public.guest_members WHERE guest_id=g.id AND active LOOP
   IF m.last_seen<now()-interval '90 seconds' THEN
    UPDATE public.guest_members SET active=false WHERE room_id=m.room_id AND guest_id=g.id;
    CONTINUE;
   END IF;
   UPDATE public.guest_members SET last_seen=now() WHERE room_id=m.room_id AND guest_id=g.id;
   v_cursor:=COALESCE((p_payload->'cursors'->>m.room_id::text)::bigint,0);
   SELECT COALESCE(jsonb_agg(t.msg ORDER BY t.n),'[]') INTO v_rows FROM (SELECT a.id n,jsonb_build_object('id',a.id::text,'sender',a.guest_id,'name',s.display_name,'avatar',s.avatar_path,'body',a.body,'media',a.media,'createdAt',a.created_at) msg FROM public.guest_messages a JOIN public.guest_sessions s ON s.id=a.guest_id WHERE a.room_id=m.room_id AND a.id>v_cursor ORDER BY a.id ASC LIMIT 50) t;
   v_result:=v_result||jsonb_build_array(jsonb_build_object('room',public.guest_room_public(m.room_id),'messages',v_rows));
  END LOOP;
  RETURN jsonb_build_object('joined',v_result);
 END IF;
 rid:=(p_payload->>'roomId')::uuid;
 IF rid IS NOT NULL THEN
  SELECT * INTO r FROM public.guest_rooms WHERE id=rid FOR UPDATE;
  SELECT * INTO m FROM public.guest_members WHERE room_id=rid AND guest_id=g.id;
  IF r.id IS NULL THEN RETURN jsonb_build_object('error','部屋が見つかりません'); END IF;
  IF m.banned_until>now() THEN RETURN jsonb_build_object('error','連投のため、この部屋には10分間参加できません','bannedUntil',m.banned_until); END IF;
 END IF;
 IF p_action='join' THEN
  IF r.id IS NULL THEN RETURN jsonb_build_object('error','部屋が見つかりません'); END IF;
  IF NOT COALESCE(m.active,false) OR m.last_seen<now()-interval '90 seconds' THEN
   IF r.password_hash IS NOT NULL AND extensions.crypt(COALESCE(p_payload->>'password',''),r.password_hash)<>r.password_hash THEN RETURN jsonb_build_object('error','参加パスワードが違います'); END IF;
   IF r.capacity IS NOT NULL AND (SELECT count(*) FROM public.guest_members WHERE room_id=rid AND active AND last_seen>now()-interval '90 seconds')>=r.capacity THEN RETURN jsonb_build_object('error','この部屋は満員です'); END IF;
  END IF;
  INSERT INTO public.guest_members(room_id,guest_id) VALUES(rid,g.id) ON CONFLICT(room_id,guest_id) DO UPDATE SET active=true,last_seen=now();
  RETURN public.guest_room_public(rid);
 END IF;
 IF p_action='leave' THEN UPDATE public.guest_members SET active=false WHERE room_id=rid AND guest_id=g.id; RETURN jsonb_build_object('ok',true); END IF;
 IF rid IS NOT NULL AND (m.guest_id IS NULL OR NOT m.active OR m.last_seen<now()-interval '90 seconds') THEN RETURN jsonb_build_object('error','先に部屋に参加してください'); END IF;
 IF p_action='history' THEN
  IF rid IS NULL THEN RETURN jsonb_build_object('error','部屋を選んでください'); END IF;
  v_cursor:=COALESCE((p_payload->>'before')::bigint,9223372036854775807);
  SELECT COALESCE(jsonb_agg(t.msg ORDER BY t.n),'[]') INTO v_rows FROM (SELECT a.id n,jsonb_build_object('id',a.id::text,'sender',a.guest_id,'name',s.display_name,'avatar',s.avatar_path,'body',a.body,'media',a.media,'createdAt',a.created_at) msg FROM public.guest_messages a JOIN public.guest_sessions s ON s.id=a.guest_id WHERE a.room_id=rid AND a.id<v_cursor ORDER BY a.id DESC LIMIT 50) t;
  RETURN jsonb_build_object('messages',v_rows);
 END IF;
 IF p_action='upload' THEN
  v_mime:=p_payload->>'mime'; v_bytes:=(p_payload->>'size')::bigint;
  v_kind:=CASE WHEN v_mime IN ('image/jpeg','image/png','image/webp','image/gif') THEN 'image' WHEN v_mime IN ('video/mp4','video/webm','video/quicktime') THEN 'video' ELSE NULL END;
  IF v_kind IS NULL OR v_bytes IS NULL OR v_bytes<1 OR v_bytes>52428800 THEN RETURN jsonb_build_object('error','画像・動画は1ファイル50MBまでです'); END IF;
  IF rid IS NULL AND v_kind<>'image' THEN RETURN jsonb_build_object('error','プロフィールには画像を選んでください'); END IF;
  IF rid IS NOT NULL AND NOT v_kind=ANY(r.allowed) THEN RETURN jsonb_build_object('error','この種類は送信できません'); END IF;
  IF (SELECT COALESCE(sum(size_bytes),0) FROM public.guest_uploads WHERE guest_id=g.id AND created_at>now()-interval '1 day')+v_bytes>524288000 THEN RETURN jsonb_build_object('error','本日の画像・動画の送信量に達しました'); END IF;
  v_path:=g.id::text||'/'||COALESCE(rid::text,'profile')||'/'||gen_random_uuid()::text;
  INSERT INTO public.guest_uploads(path,guest_id,room_id,kind,mime,size_bytes) VALUES(v_path,g.id,rid,v_kind,v_mime,v_bytes);
  RETURN jsonb_build_object('path',v_path,'kind',v_kind);
 END IF;
 IF p_action='send' THEN
  IF rid IS NULL THEN RETURN jsonb_build_object('error','部屋を選んでください'); END IF;
  v_body:=COALESCE(p_payload->>'body',''); v_media:=COALESCE(p_payload->'media','[]');
  IF btrim(v_body)='' AND jsonb_array_length(v_media)=0 THEN RETURN jsonb_build_object('error','メッセージを入力してください'); END IF;
  IF jsonb_array_length(v_media)>50 THEN RETURN jsonb_build_object('error','画像・動画は1回50件までです'); END IF;
  IF v_body~*'https?://' AND NOT 'url'=ANY(r.allowed) THEN RETURN jsonb_build_object('error','この部屋ではURLを送信できません'); END IF;
  IF NOT 'text'=ANY(r.allowed) AND btrim(regexp_replace(v_body,'https?://[^[:space:]]+','','gi'))<>'' THEN RETURN jsonb_build_object('error','この部屋では文章を送信できません'); END IF;
  FOR v_item IN SELECT value FROM jsonb_array_elements(v_media) LOOP
   IF NOT EXISTS(SELECT 1 FROM public.guest_uploads u WHERE u.path=v_item->>'path' AND u.guest_id=g.id AND u.room_id=rid AND u.kind=v_item->>'kind' AND u.kind=ANY(r.allowed)) THEN RETURN jsonb_build_object('error','添付ファイルを確認してください'); END IF;
  END LOOP;
  SELECT count(*) INTO v_count FROM public.guest_messages WHERE room_id=rid AND guest_id=g.id AND created_at>=now()-interval '10 seconds';
  IF v_count>=3 OR (v_body<>'' AND (SELECT count(*) FROM public.guest_messages WHERE room_id=rid AND guest_id=g.id AND body=v_body AND created_at>=now()-interval '10 seconds')>=2) THEN
   UPDATE public.guest_members SET active=false,banned_until=now()+interval '10 minutes' WHERE room_id=rid AND guest_id=g.id;
   RETURN jsonb_build_object('error','連投のため、この部屋には10分間参加できません','bannedUntil',now()+interval '10 minutes');
  END IF;
  INSERT INTO public.guest_messages(room_id,guest_id,body,media) VALUES(rid,g.id,v_body,v_media);
  RETURN jsonb_build_object('ok',true);
 END IF;
 RETURN jsonb_build_object('error','操作を確認してください');
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN jsonb_build_object('error','入力内容を確認してください');
END;
$$;
REVOKE ALL ON FUNCTION public.guest_chat(text,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.guest_chat(text,text,jsonb) TO anon,authenticated,service_role;