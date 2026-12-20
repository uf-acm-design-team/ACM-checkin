-- Per-org membership threshold (AC-24).
--
-- The number of check-ins needed to become a member used to be hardcoded in
-- supabase/functions/_shared/membership.ts (a default of 3 for every org, plus
-- an override list). It now lives here, so web, mobile and the member-check-in
-- Edge Function all read the same value and each club can choose its own.
--
-- NULL means the org has no attendance-based membership: no progress bars, no
-- badges, and check-in never promotes anyone.


-- ---------------------------------------------------------------------------
-- 1. Column
-- ---------------------------------------------------------------------------

-- Never 0: `attended >= 0` is true for everyone, so every visitor (even with no
-- attendance) would read as a member. The upper bound only stops typos.
--
-- The orgs_officer_update policy lets owners and co-owners UPDATE any column of
-- their org straight from the browser, so this constraint (not the RPC below)
-- is what actually keeps bad values out.
ALTER TABLE "public"."organizations"
    ADD COLUMN "membership_threshold" integer
    CONSTRAINT "organizations_membership_threshold_range"
        CHECK ("membership_threshold" IS NULL OR "membership_threshold" BETWEEN 1 AND 100);

COMMENT ON COLUMN "public"."organizations"."membership_threshold" IS
    'Check-ins needed to become a member. NULL = no attendance-based membership.';

-- Every existing org got the old default of 3, so keep it: nothing changes for
-- any club on deploy. Orgs created after this start NULL until an owner sets
-- a number in the admin dashboard.
--
-- No GRANT needed: anon/authenticated have table-level SELECT on organizations
-- (unlike meetings, which grants column by column).
UPDATE "public"."organizations" SET "membership_threshold" = 3;


-- ---------------------------------------------------------------------------
-- 2. RPC: set_org_membership_threshold
-- ---------------------------------------------------------------------------

-- Owners and co-owners (and global admins, via has_org_role) may change the
-- number. Goes through an RPC rather than a plain UPDATE so the change is
-- written to the audit log with the old and new values; organizations has no
-- audit trigger.
CREATE OR REPLACE FUNCTION "public"."set_org_membership_threshold"(
    "p_org_id" "uuid",
    "p_threshold" integer
)
RETURNS integer
LANGUAGE "plpgsql"
SECURITY DEFINER
SET "search_path" = "public"
AS $$
DECLARE
    v_previous integer;
BEGIN
    IF NOT "public"."has_org_role"(p_org_id, ARRAY['owner', 'co-owner']) THEN
        RAISE EXCEPTION 'not authorized to change the membership threshold' USING ERRCODE = '42501';
    END IF;

    IF p_threshold IS NOT NULL AND (p_threshold < 1 OR p_threshold > 100) THEN
        RAISE EXCEPTION 'membership threshold must be between 1 and 100' USING ERRCODE = '22023';
    END IF;

    SELECT "membership_threshold" INTO v_previous
    FROM "public"."organizations"
    WHERE "id" = p_org_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'organization not found' USING ERRCODE = 'P0002';
    END IF;

    -- Nothing to change, nothing to log.
    IF v_previous IS NOT DISTINCT FROM p_threshold THEN
        RETURN p_threshold;
    END IF;

    UPDATE "public"."organizations"
    SET "membership_threshold" = p_threshold
    WHERE "id" = p_org_id;

    PERFORM "public"."_write_audit_log"(
        'org', p_org_id, 'org.membership_threshold_updated', 'organization', p_org_id,
        jsonb_build_object('from', v_previous, 'to', p_threshold)
    );

    RETURN p_threshold;
END;
$$;

REVOKE EXECUTE ON FUNCTION "public"."set_org_membership_threshold"("uuid", integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "public"."set_org_membership_threshold"("uuid", integer) TO "authenticated";
