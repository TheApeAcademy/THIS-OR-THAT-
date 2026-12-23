# QA team

`npm run qa` builds a throwaway backend (real Postgres with every migration, real PostgREST, stand-ins for Supabase Auth, Storage and Edge Functions), builds the app against it, and sends in four agents. It can't touch production.

| Agent | What it does |
|---|---|
| api | Attacks the API as a hostile user: self-promotion, impersonation, private data, fake votes |
| integrity | Races and floods: 20 taps at once, 400 votes in one request, do totals still add up |
| security | Committed secrets, tables without row security, unsafe functions, packages, headers, redirects |
| ui | 25 pages at 3 screen sizes: errors, sideways scroll, broken images, accessibility, a real vote |

Results land in `qa/report/` (report, JSON, screenshots). The exit code is 1 if anything critical or high fails, so it can gate a merge. Run part of it with `npm run qa -- api integrity`.

In Claude Code, `/qa` puts `qa-lead` in charge, with `qa-attacker` and `qa-explorer` to investigate and fix.

Needs Node 22, a local Postgres you can create databases in, and `npx playwright install chromium`. PostgREST downloads itself on Linux; on a Mac, `brew install postgrest` and set `POSTGREST_BIN`.

The local run uses stand-in photos, so it can't see hosting problems. After every deploy, open a live poll and check its photos load.

Not covered: real Gemini moderation, Flutterwave payments, passkeys, push and Avaturn, which need live services.
