-- organizations.membership_threshold and set_org_membership_threshold().
BEGIN;

SELECT plan(10);

-- An org, its owner, a co-owner and a plain member. Clerk ids are text.
CREATE TEMP TABLE ctx (org_id uuid);
INSERT INTO ctx VALUES (gen_random_uuid());
GRANT SELECT ON ctx TO authenticated, anon;

INSERT INTO public.organizations (id, name, slug, branding, membership_threshold)
SELECT org_id, 'Threshold Test', 'threshold-' || substr(org_id::text, 1, 8), '{}'::jsonb, 3 FROM ctx;

INSERT INTO public.memberships (org_id, user_id, role, status)
SELECT org_id, 'user_owner', 'owner', 'active' FROM ctx
UNION ALL SELECT org_id, 'user_coowner', 'co-owner', 'active' FROM ctx
UNION ALL SELECT org_id, 'user_member', 'member', 'active' FROM ctx;

-- 1-2. Column and its range check.
SELECT has_column('public', 'organizations', 'membership_threshold', 'organizations has membership_threshold');

SELECT throws_ok(
    $$ UPDATE public.organizations SET membership_threshold = 0 WHERE id = (SELECT org_id FROM ctx) $$,
    '23514', NULL,
    'a threshold of 0 is rejected (it would make everyone a member)'
);

-- Act as a signed-in Clerk user.
CREATE FUNCTION pg_temp.act_as(clerk_id text) RETURNS void LANGUAGE sql AS $$
    SELECT set_config('request.jwt.claims', json_build_object('sub', clerk_id, 'role', 'authenticated')::text, true);
$$;

SET LOCAL ROLE authenticated;

-- 3-4. Owner can change it, and the change is audited.
SELECT pg_temp.act_as('user_owner');
SELECT is(
    public.set_org_membership_threshold((SELECT org_id FROM ctx), 5),
    5,
    'owner can set the threshold'
);

RESET ROLE;
SELECT is(
    (SELECT metadata FROM public.audit_log
     WHERE org_id = (SELECT org_id FROM ctx) AND action = 'org.membership_threshold_updated'
     ORDER BY created_at DESC LIMIT 1),
    '{"from": 3, "to": 5}'::jsonb,
    'the change is written to the audit log with old and new values'
);
SET LOCAL ROLE authenticated;

-- 5. Co-owner can change it.
SELECT pg_temp.act_as('user_coowner');
SELECT is(
    public.set_org_membership_threshold((SELECT org_id FROM ctx), 2),
    2,
    'co-owner can set the threshold'
);

-- 6. NULL turns attendance-based membership off.
SELECT is(
    public.set_org_membership_threshold((SELECT org_id FROM ctx), NULL),
    NULL,
    'NULL is allowed (no attendance-based membership)'
);

-- 7. Out of range is rejected by the RPC.
SELECT throws_ok(
    $$ SELECT public.set_org_membership_threshold((SELECT org_id FROM ctx), 0) $$,
    '22023', NULL,
    'the RPC rejects 0'
);

-- 8. A plain member cannot change it.
SELECT pg_temp.act_as('user_member');
SELECT throws_ok(
    $$ SELECT public.set_org_membership_threshold((SELECT org_id FROM ctx), 4) $$,
    '42501', NULL,
    'a plain member cannot set the threshold'
);

-- 9. Signed-out callers cannot run it at all.
RESET ROLE;
SET LOCAL ROLE anon;
SELECT throws_ok(
    $$ SELECT public.set_org_membership_threshold((SELECT org_id FROM ctx), 4) $$,
    '42501', NULL,
    'anon cannot execute the RPC'
);

-- 10. Final value is the co-owner's NULL.
RESET ROLE;
SELECT is(
    (SELECT membership_threshold FROM public.organizations WHERE id = (SELECT org_id FROM ctx)),
    NULL,
    'stored threshold reflects the last successful change'
);

SELECT * FROM finish();
ROLLBACK;
