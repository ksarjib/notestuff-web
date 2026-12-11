# NoteStuff Database Migrations

All SQL required for the app to run lives in `supabase/migrations/`.

## Required tables
| Migration | Tables | Purpose |
|-----------|--------|---------|
| `000_init_notes.sql` | `notes`, `note_invites` | Canvas notes + invites |
| `001_my_day_and_social.sql` | `my_day_posts`, `social_posts` | My Day persistence + Social feed |
| `002_schema_migrations.sql` | `schema_migrations` | Tracks applied migrations |

## How to apply

### Option A — Supabase SQL Editor (recommended)
1. Open your project → SQL Editor.
2. Run the files **in order**:
   - `000_init_notes.sql`
   - `001_my_day_and_social.sql`
   - `002_schema_migrations.sql`
3. Each file is idempotent (`create table if not exists`, policies wrapped so re-running is safe).

### Option B — Supabase CLI
```bash
# From the project root (after `supabase init` if needed)
supabase db push
```
Or link and apply:
```bash
supabase link --project-ref hdqhmagigfmsufjnqkye
supabase db push
```

### Option C — Check what’s applied
```sql
select * from public.schema_migrations order by version;
```

## Adding a new migration
1. Create the next numbered file: `003_your_change.sql`
2. Make it idempotent.
3. At the end, record it:
   ```sql
   insert into public.schema_migrations (version, name)
   values ('003', 'your_change')
   on conflict (version) do nothing;
   ```
4. Commit the file so everyone (and CI) can see it.

## Notes
- Row Level Security is enabled on all tables.
- The app uses the Supabase publishable key; policies must allow the signed-in user to read/write their own rows.
- `social_posts` is readable by anyone (feed); only the owner can insert/update/delete.
