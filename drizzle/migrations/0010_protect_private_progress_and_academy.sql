CREATE OR REPLACE FUNCTION public.is_plus(_user_id uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' AND (auth.uid() IS NULL OR (auth.uid() IS DISTINCT FROM _user_id AND NOT public.is_admin_or_higher(auth.uid()))) THEN RAISE EXCEPTION 'Acceso no autorizado' USING ERRCODE='42501'; END IF;
 RETURN EXISTS(SELECT 1 FROM public.subscriptions WHERE user_id=_user_id AND plan='plus' AND status='active' AND (expires_at IS NULL OR expires_at>now()));
END $$;
CREATE OR REPLACE FUNCTION public.is_premium(_user_id uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' AND (auth.uid() IS NULL OR (auth.uid() IS DISTINCT FROM _user_id AND NOT public.is_admin_or_higher(auth.uid()))) THEN RAISE EXCEPTION 'Acceso no autorizado' USING ERRCODE='42501'; END IF;
 RETURN EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role IN ('founder','admin')) OR EXISTS(SELECT 1 FROM public.subscriptions WHERE user_id=_user_id AND plan IN ('premium','plus') AND status='active' AND (expires_at IS NULL OR expires_at>now()));
END $$;
CREATE OR REPLACE FUNCTION public.member_level(_uid uuid)
RETURNS integer LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' AND (auth.uid() IS NULL OR (auth.uid() IS DISTINCT FROM _uid AND NOT public.is_moderator_or_higher(auth.uid()))) THEN RAISE EXCEPTION 'Acceso no autorizado' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT max(l) FROM generate_series(1,100) l WHERE round(40*power(greatest(l-1,0),1.6)) <= coalesce((SELECT xp FROM public.hunter_xp WHERE user_id=_uid),0)),1);
END $$;
DO $migration$
DECLARE f record; definition text; guard text;
BEGIN
 FOR f IN SELECT p.oid,p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('cosmetic_allowed','staff_program_progress','staff_exam_policy') LOOP
  definition:=pg_get_functiondef(f.oid);
  guard:=format(E'BEGIN\n IF auth.role() IS DISTINCT FROM ''service_role'' AND (auth.uid() IS NULL OR (auth.uid() IS DISTINCT FROM %s AND NOT public.is_admin_or_higher(auth.uid()))) THEN RAISE EXCEPTION ''Acceso no autorizado'' USING ERRCODE=''42501''; END IF;\n',CASE WHEN f.proname='staff_program_progress' THEN '_user' ELSE '_uid' END);
  IF position('BEGIN' IN definition)=0 THEN RAISE EXCEPTION 'Función inesperada: %',f.proname; END IF;
  EXECUTE regexp_replace(definition,'BEGIN',guard);
 END LOOP;
END $migration$;
REVOKE EXECUTE ON FUNCTION public.is_plus(uuid),public.is_premium(uuid),public.member_level(uuid),public.cosmetic_allowed(uuid,text,text),public.staff_program_progress(uuid),public.staff_exam_policy(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.is_plus(uuid),public.is_premium(uuid),public.member_level(uuid),public.cosmetic_allowed(uuid,text,text),public.staff_program_progress(uuid),public.staff_exam_policy(uuid,uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.get_user_level(_user_id uuid)
RETURNS TABLE(xp integer,staff_xp integer,streak integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT h.xp::integer,CASE WHEN auth.uid()=_user_id OR public.is_moderator_or_higher(auth.uid()) THEN h.staff_xp::integer ELSE 0 END,CASE WHEN auth.uid()=_user_id OR public.is_moderator_or_higher(auth.uid()) THEN h.streak::integer ELSE 0 END FROM public.hunter_xp h WHERE h.user_id=_user_id AND auth.uid() IS NOT NULL
$$;
DROP POLICY IF EXISTS announcements_read ON public.announcements;
CREATE POLICY announcements_public_read ON public.announcements FOR SELECT TO anon USING(active AND audience='all' AND (expires_at IS NULL OR expires_at>now()));
CREATE POLICY announcements_authorized_read ON public.announcements FOR SELECT TO authenticated USING(public.is_admin_or_higher(auth.uid()) OR (active AND (expires_at IS NULL OR expires_at>now()) AND (audience='all' OR (audience='staff' AND public.is_moderator_or_higher(auth.uid())) OR (audience='premium' AND public.is_premium(auth.uid())))));
DROP POLICY IF EXISTS "enroll own" ON public.academy_enrollments;
CREATE POLICY academy_enrollment_read ON public.academy_enrollments FOR SELECT TO authenticated USING(user_id=auth.uid());
DROP POLICY IF EXISTS "lesson progress own" ON public.academy_lesson_progress;
CREATE POLICY academy_progress_read ON public.academy_lesson_progress FOR SELECT TO authenticated USING(user_id=auth.uid());
REVOKE INSERT,UPDATE,DELETE ON public.academy_enrollments,public.academy_lesson_progress,public.academy_certificates FROM anon,authenticated;
GRANT SELECT ON public.academy_enrollments,public.academy_lesson_progress TO authenticated;
GRANT ALL ON public.academy_enrollments,public.academy_lesson_progress,public.academy_certificates TO service_role;
CREATE TABLE public.academy_study_sessions(user_id uuid NOT NULL,lesson_id uuid NOT NULL REFERENCES public.academy_lessons(id) ON DELETE CASCADE,started_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(user_id,lesson_id));
GRANT SELECT ON public.academy_study_sessions TO authenticated;
GRANT ALL ON public.academy_study_sessions TO service_role;
ALTER TABLE public.academy_study_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY study_sessions_owner_read ON public.academy_study_sessions FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE OR REPLACE FUNCTION public.academy_start_lesson(_lesson_id uuid)
RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE started timestamptz;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'No autenticado' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.academy_lessons l JOIN public.academy_courses c ON c.id=l.course_id WHERE l.id=_lesson_id AND c.is_published) THEN RAISE EXCEPTION 'Lección no disponible' USING ERRCODE='42501'; END IF;
 INSERT INTO public.academy_study_sessions(user_id,lesson_id) VALUES(auth.uid(),_lesson_id) ON CONFLICT DO NOTHING;
 SELECT started_at INTO started FROM public.academy_study_sessions WHERE user_id=auth.uid() AND lesson_id=_lesson_id;
 RETURN started;
END $$;
CREATE OR REPLACE FUNCTION public.academy_enroll(_course_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'No autenticado' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.academy_courses WHERE id=_course_id AND is_published) THEN RAISE EXCEPTION 'Curso no disponible' USING ERRCODE='42501'; END IF;
 INSERT INTO public.academy_enrollments(user_id,course_id) VALUES(auth.uid(),_course_id) ON CONFLICT DO NOTHING;
END $$;
DO $migration$
DECLARE definition text;
BEGIN
 definition:=pg_get_functiondef('public.academy_complete_lesson(uuid,integer)'::regprocedure);
 definition:=replace(definition,'_completed boolean := false;',E'_completed boolean := false;\n _started timestamptz;\n _required int;\n _elapsed int;');
 definition:=replace(definition,'SELECT course_id INTO _course FROM public.academy_lessons WHERE id = _lesson_id;',E'SELECT l.course_id, greatest(l.duration_minutes,1)*60 INTO _course,_required FROM public.academy_lessons l JOIN public.academy_courses c ON c.id=l.course_id WHERE l.id=_lesson_id AND c.is_published;');
 definition:=replace(definition,'IF _course IS NULL THEN RAISE EXCEPTION ''Lección no encontrada''; END IF;',E'IF _course IS NULL THEN RAISE EXCEPTION ''Lección no disponible'' USING ERRCODE=''42501''; END IF;\n PERFORM pg_advisory_xact_lock(hashtextextended(_uid::text || _course::text,0));\n IF EXISTS(SELECT 1 FROM public.academy_lesson_progress WHERE user_id=_uid AND lesson_id=_lesson_id) THEN\n RETURN jsonb_build_object(''progress'',(SELECT progress_percent FROM public.academy_enrollments WHERE user_id=_uid AND course_id=_course),''completed'',EXISTS(SELECT 1 FROM public.academy_certificates WHERE user_id=_uid AND course_id=_course),''certificate'',(SELECT code FROM public.academy_certificates WHERE user_id=_uid AND course_id=_course));\n END IF;\n SELECT started_at INTO _started FROM public.academy_study_sessions WHERE user_id=_uid AND lesson_id=_lesson_id;\n IF _started IS NULL OR now() < _started + make_interval(secs=>_required) THEN RAISE EXCEPTION ''Completa el tiempo de estudio de esta lección antes de continuar'' USING ERRCODE=''42501''; END IF;\n _elapsed:=least(_required,extract(epoch FROM now()-_started)::int);');
 definition:=replace(definition,'GREATEST(_minutes,0)','greatest(_elapsed/60,1)');
 EXECUTE definition;
END $migration$;
REVOKE EXECUTE ON FUNCTION public.academy_start_lesson(uuid),public.academy_enroll(uuid),public.academy_complete_lesson(uuid,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.academy_start_lesson(uuid),public.academy_enroll(uuid),public.academy_complete_lesson(uuid,integer) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.increment_tutorial_view(_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN UPDATE public.tutorials SET views_count=views_count+1 WHERE id=_id AND NOT is_hidden; END $$;
CREATE OR REPLACE FUNCTION public.increment_news_view(_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN UPDATE public.news SET views_count=views_count+1 WHERE id=_id AND NOT is_hidden AND (scheduled_at IS NULL OR scheduled_at<=now()) AND published_at<=now(); END $$;