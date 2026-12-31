# LoveLoop

## Deploy
1. Create a project at supabase.com. In SQL Editor, run `supabase/schema.sql` once, then `supabase/add-code.sql` once. (If `pg_cron` fails, enable it under Integrations and rerun the last two lines.)
2. Authentication: keep "Confirm email" on, set the minimum password length to 8.
3. Push this folder to a GitHub repository (`package.json` at the root).
4. In Vercel, Add New > Project, import the repository, and add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (secret)
   - `CRON_SECRET` (any long random string)
5. Deploy. Then in Supabase > Authentication > URL Configuration, set Site URL and Redirect URL to your Vercel address.
6. Configure custom SMTP before real users: Supabase's built-in mailer is for testing only.

Local run: copy `.env.example` to `.env.local`, then `npm install && npm run dev`.

## Test with two accounts (plus a third outsider)
Sign up, chat, send a photo, open a view-once item twice, block, and confirm the outsider sees nothing.

## Not yet built
GIFs, typing/online status, delivery/read receipts, reactions, profile editing and avatar, privacy settings,
automated tests, legal/safety pages, monitoring.
Photo limit is 4 MB (not 8) because of Vercel's function response limit. MIME checks use the declared type, not file contents.
No end-to-end encryption.
