-- supabase/seed.sql
-- Minimal dummy data for local dev. Safe to re-run after `supabase db reset`.

BEGIN;

-- 1) Organizations (with branding templates)
INSERT INTO public.organizations (slug, name, membership_threshold, branding)
VALUES
  ('aed', 'AED', 3, '{
    "colors": {
      "primary": "#b65d5f",
      "background": "#1f1919",
      "backgroundSecondary": "#2a2020",
      "accent": "#e13b35",
      "text": "#ffffff"
    },
    "particleColor": "#b65d5f"
  }'::jsonb),
  ('acm', 'ACM', 3, '{
    "colors": {
      "primary": "#FA4616",
      "background": "#0021A5",
      "backgroundSecondary": "#001B87",
      "accent": "#FA4616",
      "text": "#ffffff"
    },
    "particleColor": "#ffffff",
    "logo": { "crest": "/acm-logo.png", "wordmark": "/acm-logo.png" }
  }'::jsonb),
  ('colorstack', 'ColorStack', 3, '{
    "colors": {
      "primary": "#6D28D9",
      "background": "#1E1B2E",
      "backgroundSecondary": "#2A2540",
      "accent": "#8B5CF6",
      "text": "#ffffff"
    },
    "particleColor": "#8B5CF6",
    "logo": { "crest": "/colorStackLogo.png", "wordmark": "/colorStackLogo.png" }
  }'::jsonb)
ON CONFLICT (slug) DO UPDATE
  SET name = EXCLUDED.name,
      membership_threshold = EXCLUDED.membership_threshold,
      branding = EXCLUDED.branding;

-- 2) Meetings (one active now + one past per org)
WITH orgs AS (
  SELECT id, slug
  FROM public.organizations
  WHERE slug IN ('aed', 'acm', 'colorstack')
)
INSERT INTO public.meetings (org_id, title, start_time, end_time, status, form_schema)
SELECT
  o.id,
  CASE o.slug
    WHEN 'aed' THEN 'AED General Body Meeting'
    WHEN 'acm' THEN 'ACM Workshop'
    WHEN 'colorstack' THEN 'ColorStack Community Meetup'
  END,
  (now() - interval '15 minutes'),
  (now() + interval '45 minutes'),
  true,
  -- Covers several question types so the check-in form and the Responses
  -- summary can both be exercised locally without hand-building a form.
  '[
    {"id": "q_seed_source", "type": "multiple_choice", "required": true,
     "label": "How did you hear about this?",
     "options": ["Instagram", "A friend", "In class", "Flyer"]},
    {"id": "q_seed_friend", "type": "checkboxes", "required": false,
     "label": "What are you hoping to get out of today?",
     "options": ["Meet people", "Learn something", "Free food", "Resume"]},
    {"id": "q_seed_rating", "type": "scale", "required": false,
     "label": "How familiar are you with the topic already?",
     "scale": {"min": 1, "max": 5, "min_label": "New to it", "max_label": "Very familiar"}},
    {"id": "q_seed_notes", "type": "long_text", "required": false,
     "label": "Anything you want the officers to know?"}
  ]'::jsonb
FROM orgs o;

WITH orgs AS (
  SELECT id, slug
  FROM public.organizations
  WHERE slug IN ('aed', 'acm', 'colorstack')
)
INSERT INTO public.meetings (org_id, title, start_time, end_time, status, form_schema)
SELECT
  o.id,
  CASE o.slug
    WHEN 'aed' THEN 'AED Past Event'
    WHEN 'acm' THEN 'ACM Past Event'
    WHEN 'colorstack' THEN 'ColorStack Past Event'
  END,
  (now() - interval '14 days'),
  (now() - interval '14 days' + interval '1 hour'),
  false,
  -- Attendance-only meeting: check-in is a single tap, no form.
  '[]'::jsonb
FROM orgs o;

-- 3) Attendees (global people)
INSERT INTO public.attendees (email, first_name, last_name, grad_year, admin)
VALUES
  ('alice@ufl.edu', 'Alice', 'Nguyen', '2027', false),
  ('bryce@ufl.edu', 'Bryce', 'Miller', '2026', true),
  ('carlos@ufl.edu', 'Carlos', 'Santos', '2025', false)
ON CONFLICT DO NOTHING;

-- 4) Attendance rows (each attendee checks into one org's currently-active meeting)
WITH
  org_ids AS (
    SELECT slug, id
    FROM public.organizations
    WHERE slug IN ('aed', 'acm', 'colorstack')
  ),
  active_meetings AS (
    SELECT m.id AS meeting_id, m.org_id
    FROM public.meetings m
    WHERE m.status = true
      AND m.start_time <= now()
      AND m.end_time >= now()
  ),
  a AS (
    SELECT id AS attendee_id, lower(trim(email)) AS email_n
    FROM public.attendees
    WHERE lower(trim(email)) IN ('alice@ufl.edu','bryce@ufl.edu','carlos@ufl.edu')
  )
INSERT INTO public.attendance (org_id, meeting_id, attendee_id, source, answers)
SELECT
  o.id AS org_id,
  am.meeting_id,
  a.attendee_id,
  'seed' AS source,
  -- Keyed by the question ids in the active meeting's form_schema above.
  -- q_seed_notes is deliberately absent: an unanswered optional question is
  -- represented by the key being missing, not by an empty string.
  '{
     "q_seed_source": "Instagram",
     "q_seed_friend": ["Meet people", "Free food"],
     "q_seed_rating": 3
   }'::jsonb
FROM (VALUES
  ('aed','alice@ufl.edu'),
  ('acm','bryce@ufl.edu'),
  ('colorstack','carlos@ufl.edu')
) AS map(slug, email_n)
JOIN org_ids o ON o.slug = map.slug
JOIN active_meetings am ON am.org_id = o.id
JOIN a ON a.email_n = map.email_n;

COMMIT;
