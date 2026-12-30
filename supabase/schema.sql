-- LoveLoop database schema. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now()
);
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);
create table if not exists public.conversation_members (
  conversation_id uuid references public.conversations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key(conversation_id,user_id)
);
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text,
  media_path text,
  message_type text not null default 'text' check(message_type in ('text','photo','gif','view_once')),
  expires_at timestamptz,
  viewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint message_has_content check(body is not null or media_path is not null)
);
create index if not exists messages_conversation_created_idx on public.messages(conversation_id,created_at desc);
create index if not exists messages_expiry_idx on public.messages(expires_at) where expires_at is not null;

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

create policy "profiles visible to signed-in users" on public.profiles for select to authenticated using (true);
create policy "users create own profile" on public.profiles for insert to authenticated with check (id=auth.uid());
create policy "users update own profile" on public.profiles for update to authenticated using (id=auth.uid());

create policy "members can view conversations" on public.conversations for select to authenticated
using (exists(select 1 from public.conversation_members m where m.conversation_id=id and m.user_id=auth.uid()));
create policy "members can view membership" on public.conversation_members for select to authenticated using (
  exists(select 1 from public.conversation_members mine where mine.conversation_id=conversation_id and mine.user_id=auth.uid())
);
create policy "members can create membership" on public.conversation_members for insert to authenticated with check(user_id=auth.uid());
create policy "members can read messages" on public.messages for select to authenticated using (
  exists(select 1 from public.conversation_members m where m.conversation_id=messages.conversation_id and m.user_id=auth.uid())
);
create policy "members can send messages" on public.messages for insert to authenticated with check (
  sender_id=auth.uid() and exists(select 1 from public.conversation_members m where m.conversation_id=messages.conversation_id and m.user_id=auth.uid())
);
create policy "members can mark own received message viewed" on public.messages for update to authenticated using (
  exists(select 1 from public.conversation_members m where m.conversation_id=messages.conversation_id and m.user_id=auth.uid())
) with check (
  exists(select 1 from public.conversation_members m where m.conversation_id=messages.conversation_id and m.user_id=auth.uid())
);

-- Private bucket. Create it in Storage if it is not created separately.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('private-chat-media','private-chat-media',false,8388608,array['image/jpeg','image/png','image/webp','image/gif'])
on conflict(id) do nothing;
create policy "conversation members upload media" on storage.objects for insert to authenticated with check (
 bucket_id='private-chat-media'
);
create policy "authenticated media access" on storage.objects for select to authenticated using (
 bucket_id='private-chat-media'
);

-- Expiry must be enforced server-side. Schedule this function with Supabase
-- Cron (for example once per minute); browser timers alone are not secure.
create or replace function public.delete_expired_messages()
returns integer language plpgsql security definer set search_path=public as $$
declare removed integer;
begin
 delete from public.messages where expires_at is not null and expires_at <= now();
 get diagnostics removed = row_count;
 return removed;
end; $$;
revoke all on function public.delete_expired_messages() from public, anon, authenticated;
-- Configure a Supabase Cron job using the dashboard or pg_cron:
-- select cron.schedule('loveloop-expiry','* * * * *','select public.delete_expired_messages()');
