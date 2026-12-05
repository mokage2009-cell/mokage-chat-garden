CREATE TABLE public.image_requests(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','success','failed')), created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.image_requests TO authenticated;
GRANT ALL ON public.image_requests TO service_role;
ALTER TABLE public.image_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read own image usage" ON public.image_requests FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE INDEX image_usage_lookup ON public.image_requests(user_id,created_at);
CREATE FUNCTION public.image_quota() RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT GREATEST(0,3-count(*)::integer) FROM public.image_requests WHERE user_id=auth.uid() AND status IN ('pending','success') AND created_at >= date_trunc('day',now() AT TIME ZONE 'Asia/Tokyo') AT TIME ZONE 'Asia/Tokyo' $$;
REVOKE ALL ON FUNCTION public.image_quota() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.image_quota() TO authenticated;
CREATE FUNCTION public.reserve_image_generation() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_id uuid; v_last timestamptz; v_remaining integer;
BEGIN
 IF public.current_login_id() IS NULL THEN RAISE EXCEPTION 'authentication required'; END IF;
 PERFORM pg_advisory_xact_lock(6102045);
 v_remaining:=public.image_quota();
 IF v_remaining<=0 THEN RETURN jsonb_build_object('reason','limit','remaining',0); END IF;
 SELECT max(created_at) INTO v_last FROM public.image_requests;
 IF v_last > clock_timestamp()-interval '45 seconds' THEN RETURN jsonb_build_object('reason','busy','remaining',v_remaining); END IF;
 INSERT INTO public.image_requests(user_id) VALUES(auth.uid()) RETURNING id INTO v_id;
 RETURN jsonb_build_object('id',v_id,'remaining',v_remaining-1);
END $$;
REVOKE ALL ON FUNCTION public.reserve_image_generation() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reserve_image_generation() TO authenticated;