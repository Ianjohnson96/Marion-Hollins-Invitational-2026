# Marion Hollins Invitational 2026

Informational site for the Marion Hollins Invitational at Pasatiempo Golf Club — schedule, flights, formats, the Horse Race, parimutuel betting, and contests. Built with Next.js 16 + Supabase, matching the `pasatiempo-events` stack.

The whole page is one client component (`components/EventSite.tsx`) with tabbed sections. Team rosters / flight assignments on the **Flights** tab load from Supabase; until you add data (or connect Supabase), that section shows a "TBA" placeholder.

## Local development

```bash
npm install
cp .env.example .env.local   # then fill in your Supabase values
npm run dev                  # http://localhost:3000
```

The site runs fine with **no** Supabase env vars — the Flights roster just shows the placeholder.

## Supabase setup

1. In your Supabase project: **SQL Editor** → paste the contents of [`supabase/schema.sql`](supabase/schema.sql) → **Run**. This creates the `teams` and `team_players` tables (RLS on, no public policies — the site reads them with the service-role key).
2. Copy your keys from **Project → Settings → API** into `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (secret — server only)
3. Add teams/players via the Supabase **Table Editor**:
   - `teams`: set `flight` (1, 2, or 3) and optionally `horse_race_flight` (`green1`, `green2`, or `combo`) and a `name`.
   - `team_players`: `team_id` (the team's id), `name`, `is_member` (true = member, false = guest), `sort`.

Roster changes appear on the live site within ~60 seconds (page revalidates hourly-safe at `revalidate = 60`).

## Deploy: GitHub → Vercel

### 1. Push to GitHub
From this folder:

```bash
git init
git add -A
git commit -m "Marion Hollins Invitational site"
git branch -M main
# create an empty repo on github.com first (no README), then:
git remote add origin https://github.com/<your-username>/marion-hollins-invitational.git
git push -u origin main
```

### 2. Import into Vercel
- Vercel dashboard → **Add New… → Project** → import the GitHub repo.
- Framework preset auto-detects **Next.js**. No build settings to change.
- Before the first deploy, add the three env vars under **Environment Variables** (same names as above). Apply to Production (and Preview if you want).
- Deploy. Every `git push` to `main` redeploys automatically.

## Updating content

- **Text / schedule / formats / prizes:** edit `components/EventSite.tsx`, commit, push.
- **Photos:** replace files in `public/images/` (keep the same names), commit, push.
- **Rosters / flights:** edit rows in Supabase — no code change or redeploy needed.

## Notes

- Display type is Cormorant Garamond, self-hosted in `app/fonts/` via `next/font/local` (no external font CDN).
- Course photography and the Pasatiempo crest are in `public/images/`. Historical Marion Hollins photographs are public domain (Library of Congress / pre-1929).
- Light and dark themes both supported via `prefers-color-scheme`.
