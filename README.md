# LoveLoop ❤️

A dark-romantic private chat starter built with Next.js 15, React, Supabase and Vercel.

## Included in this starter

- Responsive dark romantic chat interface
- Sample conversations to preview the experience immediately
- Chat composer, emoji reactions and romantic GIF picker
- Message timer selector: 24 hours / view once / keep
- Photo preview picker
- Supabase email/password sign-in and sign-up wiring
- PostgreSQL schema with conversation membership and message RLS policies
- Private media bucket definition and server-side expiry function
- Vercel-compatible Next.js project configuration

## Important implementation status

The UI is interactive and runs in preview mode without credentials. The supplied Supabase client enables authentication when configured. The sample conversation list is demo data; it is **not yet connected to live database queries, realtime subscriptions, signed media delivery or server-side view-once consumption**. Complete those integration steps before inviting real users.

A browser-only timer is not a secure expiry mechanism. Use the included SQL expiry function with Supabase Cron. For true view-once behavior, implement an authenticated server-side consume endpoint that atomically sets `viewed_at`, returns a short-lived signed URL once, and prevents subsequent reads. No app can prevent screenshots or external-camera captures.

## Run locally

1. Install Node.js 20 or later.
2. Create a Supabase project at https://supabase.com.
3. Copy `.env.example` to `.env.local` and add your project URL and anon key.
4. In Supabase SQL Editor, run `supabase/schema.sql`.
5. Enable email/password authentication in Supabase Auth.
6. Run:

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. Import the repository at https://vercel.com/new.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel Project Settings → Environment Variables.
4. Deploy.

## Production checklist before launch

- Implement profile creation on sign-up and user discovery/invites.
- Add secure conversation creation and membership management.
- Replace sample chat state with Supabase queries and Realtime channels.
- Add server-side signed upload/download URLs for the private bucket.
- Add atomic view-once media consumption and enforce expiry on the server.
- Restrict storage policies to conversation membership (use a conversation-id path and membership lookup; do not leave broad authenticated access in production).
- Add rate limits, abuse reporting, blocking, moderation and account deletion.
- Add end-to-end encryption if required. Supabase transport/storage security alone is not end-to-end encryption.
- Test RLS with multiple accounts before production.

## Environment variables

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```
