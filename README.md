# Bloom in Green 7.0 · Demo app

Demo attendee app and organiser dashboard for Bloom in Green 7.0. Not an official page.

```bash
npm install
cp .env.example .env.local   # fill in the Supabase URL and publishable key
npm run dev                  # http://localhost:5173
```

- `/` Welcome (first open) · `/discover` · `/schedule` · `/map` · `/alerts` · `/roadmap` · `/p/:code` shared plan · `/organiser` dashboard
- Programme data: `supabase/programme.csv` → `npm run seed:build` → `supabase/seed.sql` + `src/data/programme.snapshot.json`
- Database: `supabase/migrations/*.sql`, then `supabase/seed.sql`

See `CLAUDE.md` for build rules.
