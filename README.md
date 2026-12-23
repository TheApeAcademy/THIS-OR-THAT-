# This or That

A preference app for Gen Z. You vote between two (or more) options, and every vote builds your **Preference DNA**: a profile of what you actually choose, not what you say you like.

**Status:** built, pre-launch. Live preview: https://this-or-that-fawn-rho.vercel.app

## What it does

- **Vote** on comparisons (text or images, two or more options), with live percentage results, a mixed feed, topics, hashtags, search and an explore page.
- **Preference DNA profile**, shareable cards (`/card/[slug]`), side-by-side compatibility (`/compare/[userA]/[userB]`) and per-subject rankings.
- **Create** comparisons, with stock-image search (Pexels, Unsplash), AI help to improve a question, and duplicate detection.
- **Duels and rivalries**, **groups**, **play mode** with trivia and scoring, streaks and leaderboards.
- **Social:** follows, likes, saves, captions, comments, notifications, and owner controls to pin a comparison or lock its comments.
- **AI features (Gemini, server-side):** "Tell me about me", profile Q&A, answer summaries and an AI opinion in debates.
- **3D avatars** via Avaturn and React Three Fiber, plus DiceBear styles.
- **Pro plan** paid through Flutterwave, confirmed by a verified webhook.
- **Account security:** passkeys (WebAuthn), multi-factor sign-in with backup codes, password reset, and self-service account deletion.
- **Safety:** reporting, admin moderation, suspension, blocks and mutes, content-length guards, and rate limits on creation, comments and votes, enforced in the database.
- **Installable PWA.**

## Stack

| Layer | Tech |
|---|---|
| App | Next.js (App Router), React, TypeScript, Tailwind CSS, Framer Motion, Recharts |
| 3D | Three.js, React Three Fiber, Avaturn SDK |
| Backend | Supabase: Postgres with Row-Level Security, Auth, Storage, Edge Functions (Deno) |
| AI | Gemini API, called only from Edge Functions |
| Payments | Flutterwave |
| Hosting | Vercel |

The schema lives in `supabase/migrations/` (134 migrations). RLS is on for every table. Abuse limits are restrictive RLS policies, so they can only narrow access, never widen it. Locks such as "comments locked" are enforced server-side, not just in the UI.

## Run locally

Needs Node 22.

```bash
npm install
# create .env.local with the values below
npm run dev
```

`.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_FLUTTERWAVE_PUBLIC_KEY=
NEXT_PUBLIC_AVATURN_SUBDOMAIN=
```

Edge Function secrets (set with `supabase secrets set`): `GEMINI_API_KEY`, `PEXELS_API_KEY`, `UNSPLASH_ACCESS_KEY`, `FLUTTERWAVE_SECRET_KEY`, `FLUTTERWAVE_SECRET_HASH`, `WEBAUTHN_RP_ID`, `WEBAUTHN_ORIGIN`.

## Database tests

`supabase/tests/run_tests.sh` builds a throwaway database from every migration on a plain local Postgres (with a small stub for the Supabase pieces: roles, `auth`, `storage`), then runs each `*_test.sql` against it as the real API roles under RLS. `anonymity_test.sql` covers masked comments, private votes, anonymous mode, card-compare leaks, blocks through masks, and comment delete/undo.

```bash
supabase/tests/run_tests.sh
```

## QA

`npm run test:db` runs the database tests. `npm run qa` sends the QA team through a throwaway copy of the whole app: attacks on the API, vote races, security checks and every main page at three screen sizes. See `qa/README.md`.

## Before launch

- Deploy `moderate-text` and `moderate-image`, then apply migrations 0130 to 0134. 0132 must go out together with the app.
- Test against live services: Flutterwave payment, a passkey sign-in, a push notification, an Avaturn avatar, and one image that should be blocked.
- Add a Content-Security-Policy.

Built by Banks · Zebraish Studio
