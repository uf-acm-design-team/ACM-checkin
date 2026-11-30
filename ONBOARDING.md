# ACM Check-in — Developer Onboarding

Welcome to the team! This guide walks you from a fresh clone to a fully working local dev environment in about 20 minutes. If you hit a snag, ping your team lead.

## What you're building on

- **Next.js 16** (App Router) — frontend and API routes
- **Clerk** — authentication (sign-in, sign-up, sessions)
- **Supabase** — Postgres database + Edge Functions
- **Tailwind CSS v4** — styling

Auth flows through Clerk. The database is reached with the Supabase JS client using local credentials in development.

## 1. Prerequisites

Install these once. You only need to do this on a new machine.

### Required

| Tool               | Purpose                           | Install                                                                              |
| ------------------ | --------------------------------- | ------------------------------------------------------------------------------------ |
| **Node.js 20+**    | Runs Next.js and the setup script | [nodejs.org](https://nodejs.org) or `nvm install 20`                                 |
| **Docker Desktop** | Runs the local Supabase stack     | [docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop) |
| **Git**            | Source control                    | Likely already installed                                                             |

Verify each:

```bash
node --version    # v20.x or higher
docker --version  # any recent version
git --version
```

Docker must be **running** before you start the setup script. Open Docker Desktop and wait for the whale icon to settle in your menu bar / system tray.

### Recommended

- **VS Code** with the ESLint and Tailwind CSS extensions
- **GitHub CLI** (`gh`) — makes PR work easier (`brew install gh` on Mac)

## 2. Clone the repo

```bash
git clone <repo-url> acm_checkin
cd acm_checkin
```

## 3. Create your personal Clerk dev app

Each developer runs their **own** Clerk development application. This means:

- No shared secrets to leak
- You can test sign-up flows freely without affecting teammates
- Your local Clerk users are isolated from everyone else

**Steps:**

1. Sign up at [clerk.com](https://clerk.com) using your `@ufl.edu` email (free tier is plenty).
2. From the Clerk dashboard, click **Create application**.
3. Name it something like `acm-checkin-dev-<your-name>`.
4. Under **Sign-in options**, enable **Email** (this matches our production config).
5. Click **Create application**.
6. On the next page, copy these two values — you'll input them during the setup script:
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (starts with `pk_test_...`)
   - `CLERK_SECRET_KEY` (starts with `sk_test_...`)
7. After creating your dev instance, integrate Clerk with Supabase as a third-party auth provider:
   - To integrate Supabase, go to https://dashboard.clerk.com/setup/supabase
   - Make sure you are integrating with the `acm-checkin-dev-<your-name>` application you just created

Leave the Clerk dashboard tab open in case you need to reference it.

## 4. Run the setup script

From the repo root:

```bash
npm run setup
```

This single command guides you through everything:

1. Verifies Docker is running (starts it for you on Mac/Windows if it isn't).
2. Installs npm dependencies.
3. **Prompts you to paste your Clerk Publishable Key and Secret Key** from step 3. It automatically derives your Clerk auth domain from your publishable key and passes it to Supabase.
4. Boots the local Supabase stack via Docker (with Clerk third-party auth enabled for your domain).
5. Writes `.env.local` and `supabase/functions/.env` with the auto-generated Supabase credentials and your Clerk keys.
6. Applies all database migrations from `supabase/migrations/` and seeds test data.
7. Starts Supabase Edge Functions in the background.
8. Opens Supabase Studio in your browser at `http://127.0.0.1:54323`.

> **Note:** If you ever re-run `npm run setup`, it will detect the Clerk keys in `.env.local` and skip the prompt automatically.

## 5. Start the dev server

In a new terminal (leave the setup terminal alone — it's running Edge Functions in the background):

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). You should see the landing page.

**Smoke test:** click sign-up, enter an `@ufl.edu` email, complete the flow. If you land on `/onboarding` without errors, everything is wired correctly.

> Clerk in dev mode emails the verification code to a real address. Use one you can check.
> **Note:** @ufl emails tend to quarantine dev mode emails, so either use a personal email or check your gatorcloud quarantine

## 6. What's running and where

| Service             | URL                                 | What it is                                                |
| ------------------- | ----------------------------------- | --------------------------------------------------------- |
| **Next.js app**     | http://localhost:3000               | Your dev server                                           |
| **Supabase Studio** | http://127.0.0.1:54323              | Web UI to browse the local DB                             |
| **Supabase API**    | http://127.0.0.1:54321              | REST and Auth endpoints                                   |
| **Postgres**        | localhost:54322                     | Direct DB connection (user: `postgres`, pass: `postgres`) |
| **Edge Functions**  | http://127.0.0.1:54321/functions/v1 | Local function runner                                     |
| **Inbucket**        | http://127.0.0.1:54324              | Catches all email sent by Supabase locally                |
| **Clerk dashboard** | https://dashboard.clerk.com         | Auth provider (your dev app)                              |

## 7. Day-to-day workflow

### Starting work

```bash
# In one terminal
npm run supabase:start   # if Supabase isn't already running
npm run dev              # starts Next.js
```

Onboarding (`/onboarding`) and the org admin tools call Edge Functions, so run them too:

```bash
# In another terminal
npm run dev:functions
```

### Stopping work

```bash
npm run supabase:stop    # stops the Docker containers
```

You don't have to stop Supabase between sessions, but doing so frees up memory.

## 8. Database changes — migrations

**Never edit schema by clicking around in the cloud Supabase dashboard.** Every schema change goes through a migration file checked into git. This keeps all three teams in sync. The full workflow, including what CI checks and how to fix history drift, is in [docs/MIGRATIONS.md](docs/MIGRATIONS.md).

### Creating a new migration

```bash
npx supabase migration new <descriptive_name>
# e.g. npx supabase migration new add_event_table
```

This creates an empty timestamped file in `supabase/migrations/`. Write your SQL in it:

```sql
CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations(id),
  name text NOT NULL,
  created_at timestamptz DEFAULT now()
);
```

### Testing it locally

```bash
npx supabase db reset
npx supabase db lint --level warning
npx supabase test db      # runs the pgTAP tests in supabase/tests/
```

`db reset` wipes your local DB and replays **every** migration from scratch. If your new migration is broken, you'll find out immediately. **Anything not in a migration file will be lost** — never store data in local Supabase you can't recreate.

### Sharing it with the team

1. Commit the migration file: `git add supabase/migrations/ && git commit -m "Add events table"`
2. Push and open a PR.
3. When teammates pull your branch, they run `npx supabase db reset` to get your schema.

### Applying to the cloud (lead developers only)

After merge to `main`, a lead runs:

```bash
npx supabase db push
```

This applies pending migrations to the real Supabase project. Coordinate with the other leads before doing this.

## 9. Common issues

**`npm run setup` fails at the Docker step**
Docker Desktop isn't running. Open it, wait for the whale icon to be steady (not animating), re-run.

**`Supabase did not become ready in time`**
First-time Docker image pulls can be slow on a weak connection. Re-run `npm run setup` — the images are cached after the first download.

**Sign-up works but the app errors out after**
Your Clerk keys in `.env.local` are missing or wrong. Re-check step 3 and re-run `npm run setup`. Restart `npm run dev` after updating `.env.local`.

**Onboarding fails with "Clerk server configuration is missing"**
`supabase/functions/.env` has no `CLERK_SECRET_KEY`. Re-running `npm run setup` used to leave it empty. With Supabase running, run `npm run setup:env`: it rewrites both env files from `.env.local` without resetting your database. Then restart `npm run dev:functions`.

**Port 54321 / 54322 / 54323 already in use**
Another Supabase project is running. Run `npx supabase stop` in that other project's directory, or stop all Supabase containers: `docker ps` then `docker stop <id>`.

**`db reset` complains about a migration failing**
The most recent migration has a SQL error. Open the file, fix the SQL, re-run `db reset`. Migrations must be idempotent within their own file but the full chain runs against an empty DB, so order matters.

**I committed a secret by accident**
Tell a lead immediately. Don't try to "fix" it with `git push --force` — the secret is still in history. The lead will rotate the key and rewrite history.

## 10. Where to get help

- **Setup not working?** Ping your team lead in the team channel.
- **Schema design questions?** All three leads — coordinate before adding new tables.
- **Clerk-specific questions?** [Clerk docs](https://clerk.com/docs) are excellent.
- **Supabase CLI questions?** [Supabase local dev docs](https://supabase.com/docs/guides/local-development).

## 11. Web check-in device limit

Each browser can record one attendee per meeting, across both guest and signed-in
web check-in. Other browsers on the same campus Wi-Fi have independent limits.
A retry by the same attendee reports "already checked in"; another attendee on
that browser receives "This device has already checked in for this meeting."
The device can check in at other meetings.

The check-in page GET establishes a one-year, HttpOnly, SameSite=Lax cookie
(also Secure in production). It is an opaque UUID signed using the existing
server-only SUPABASE_SERVICE_ROLE_KEY; no extra environment variable is needed.
POSTs never issue identities. Missing or invalid cookies require a page reload.
The five-attempts-per-minute guest throttle now uses device and email keys,
rather than a shared IP key. This throttle is still per server instance.

Apply migration 20261117000000_attendance_device_limit.sql before deploying
the updated actions. Its unique (meeting_id, device_id) index enforces the limit
across instances and simultaneous submissions. Only successful attendance
inserts consume the device: profile prompts, wrong passwords, invalid answers,
location failures and database errors do not. Existing attendance has NULL
device_id, so it is not retroactively associated with a browser.

This is a browser-level deterrent, not hardware identification. Clearing
cookies, private browsing, another browser, or rotating the signing key can
create a new identity. Existing native app, officer and direct database callers
that do not supply device_id retain their current behavior; this change covers
the two web server actions. After applying the migration locally, regenerate
the mobile database types with npm run gen:types in mobile/.
