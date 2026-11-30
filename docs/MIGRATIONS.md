# Database migrations

Every change to the database schema is a migration file in
`supabase/migrations/`. This doc covers how to write one, test it, and get it
to production.

## The rule

**Never change the schema by hand in the Supabase dashboard.** That covers
tables, columns, constraints, functions, policies, triggers, grants and
buckets.

We learned this the hard way. The meeting time-zone change was made in the
dashboard and never written as a migration. Production had it, but every
local database (rebuilt from migration files) didn't, so everyone's local
copy was quietly wrong until someone noticed. If it isn't in a migration
file, it doesn't exist for anyone else.

If you're tempted to make a quick fix in the dashboard, write the migration
instead. It takes two minutes.

## 1. Create a migration

From the repo root:

```bash
npx supabase migration new add_events_table
```

This creates `supabase/migrations/<timestamp>_add_events_table.sql`. Name it
in `snake_case` and describe the change (`meetings_add_room`, not `fix`). Put
your SQL in that file.

Things that bite in this repo (details in [AGENTS.md](../AGENTS.md)):

- RLS reads the caller with `auth.jwt() ->> 'sub'` (the Clerk id), never
  `auth.uid()`. Use the helpers `current_clerk_id()`,
  `current_attendee_id()` and `has_org_role()`.
- A new `meetings` column needs `GRANT SELECT (column) ON meetings TO anon,
  authenticated;`. Never grant the whole table: that exposes
  `checkin_password`.
- If a role rule changes, update `lib/org-roles.ts` too.

## 2. Test it locally

With Docker running and local Supabase started (`npm run supabase:start`):

```bash
npx supabase db reset                              # wipe, replay every migration, run seed.sql
npx supabase db lint --level warning               # SQL problems in functions
npx supabase test db                               # pgTAP tests in supabase/tests/
node scripts/check-migrations.mjs                  # filenames well-formed, no duplicate versions
```

`db reset` deletes all local data and rebuilds from scratch, so anything not
in a migration or `seed.sql` is lost. If it errors, your migration is broken.
Fix the file and run it again.

After a schema change, regenerate the mobile types:

```bash
cd mobile && npm run gen:types
```

To test the SQL logic itself, add a pgTAP file to `supabase/tests/` (see
`analytics.data.test.sql` for an example).

## 3. Open a PR

Commit the migration (and the regenerated types) and open a PR. The **DB CI**
workflow (`.github/workflows/db.yml`) runs on any PR that touches
`supabase/migrations/`, `supabase/seed.sql`, `supabase/config.toml` or
`supabase/tests/`. It runs the same four commands as above on a fresh
database. If any of them fail, CI goes red and the PR shouldn't merge.

## 4. Ship to production (lead developer)

After the PR merges, the lead runs:

```bash
npx supabase db push
```

This applies any migrations production hasn't seen yet, in order. Only the
lead does this. Nobody else pushes to production.

## Don'ts

- **Don't edit or rename a migration that has already merged.** Production
  records each one by its timestamp. Editing it means your change never runs
  in prod. Renaming it means prod sees a "new" migration plus an orphaned
  old one. Write a new migration that changes things instead.
- Don't delete migration files. To undo something, write a migration that
  reverses it.
- Don't run `db push` from a feature branch.

## Fixing history drift (lead developer)

Production keeps a list of the migrations it has applied
(`supabase_migrations.schema_migrations`). It should match the files in
`supabase/migrations/` exactly. Compare them with:

```bash
npx supabase migration list --linked
```

Each row shows a version in the **Local** column, the **Remote** column, or
both. Every row should have both.

- **Remote only** (an old renamed or deleted migration, or one made outside
  git): mark it reverted so prod forgets it. This changes only the history
  table, not the schema:

  ```bash
  npx supabase migration repair --status reverted <version>
  ```

- **Local only, but prod already has the change** (the new name of a
  renamed migration): mark it applied so `db push` doesn't run it twice:

  ```bash
  npx supabase migration repair --status applied <version>
  ```

- **Local only, and prod doesn't have it yet**: that's normal. `db push`
  applies it.

Run `migration list --linked` again until every row has both columns.
