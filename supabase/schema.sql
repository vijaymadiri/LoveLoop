create table profiles(id uuid primary key references auth.users on delete cascade, username text unique not null check(username ~ '^[a-z0-9_]{3,20}$'), display_name text not null check(length(display_name) between 1 and 40));
create table conversations(id uuid primary key default gen_random_uuid(), a uuid not null references profiles on delete cascade, b uuid not null references profiles on delete cascade, unique(a,b), check(a<b));
create table messages(id uuid primary key default gen_random_uuid(), conversation_id uuid not null references conversations on delete cascade, sender_id uuid not null references profiles on delete cascade, message_type text not null check(message_type in('text','image')), retention text not null check(retention in('keep','24h','once')), expires_at timestamptz, viewed_at timestamptz, created_at timestamptz not null default now());
create index on messages(conversation_id, created_at desc);
create table message_content(id uuid primary key references messages on delete cascade, body text check(length(body)<=4000), media_path text unique);
create table blocks(blocker_id uuid default auth.uid() references profiles on delete cascade, blocked_id uuid references profiles on delete cascade, primary key(blocker_id,blocked_id));
create table reports(id bigint generated always as identity primary key, reporter_id uuid default auth.uid() references profiles on delete set null, reported_id uuid references profiles on delete set null, details text check(length(details)<=1000), status text default 'open', created_at timestamptz default now());
create table media_trash(path text primary key);
create table search_hits(user_id uuid, at timestamptz default now());

alter table profiles enable row level security; alter table conversations enable row level security;
alter table messages enable row level security; alter table message_content enable row level security;
alter table blocks enable row level security; alter table reports enable row level security;
alter table media_trash enable row level security; alter table search_hits enable row level security;

create function is_member(c uuid) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from conversations where id=c and auth.uid() in(a,b)) $$;

create policy p1 on profiles for select using(id=auth.uid() or exists(select 1 from conversations c where auth.uid() in(c.a,c.b) and profiles.id in(c.a,c.b)));
create policy p2 on profiles for update using(id=auth.uid()) with check(id=auth.uid());
create policy c1 on conversations for select using(auth.uid() in(a,b));
create policy m1 on messages for select using(is_member(conversation_id) and (expires_at is null or expires_at>now()));
create policy mc1 on message_content for select using(exists(select 1 from messages m where m.id=message_content.id and m.retention<>'once'));
create policy b1 on blocks for all using(blocker_id=auth.uid()) with check(blocker_id=auth.uid());
create policy r1 on reports for insert with check(reporter_id=auth.uid());

create function new_user() returns trigger language plpgsql security definer set search_path=public as
$$ begin insert into profiles values(new.id, lower(new.raw_user_meta_data->>'username'), new.raw_user_meta_data->>'display_name'); return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function new_user();

create function trash_media() returns trigger language plpgsql security definer set search_path=public as
$$ begin if old.media_path is not null then insert into media_trash values(old.media_path) on conflict do nothing; end if; return old; end $$;
create trigger on_content_delete after delete on message_content for each row execute function trash_media();

create function start_chat(p_username text) returns uuid language plpgsql security definer set search_path=public as
$$ declare o uuid; c uuid; me uuid:=auth.uid(); begin
 if me is null then raise 'Sign in first'; end if;
 if (select count(*) from search_hits where user_id=me and at>now()-interval '1 minute')>=10 then raise 'Too many searches. Wait a minute.'; end if;
 insert into search_hits values(me);
 select id into o from profiles where username=lower(trim(p_username));
 if o is null or o=me or exists(select 1 from blocks where (blocker_id=o and blocked_id=me) or (blocker_id=me and blocked_id=o)) then return null; end if;
 insert into conversations(a,b) values(least(me,o),greatest(me,o)) on conflict do nothing;
 select id into c from conversations where a=least(me,o) and b=greatest(me,o); return c; end $$;

create function send_message(p_conv uuid, p_body text, p_path text, p_retention text) returns void language plpgsql security definer set search_path=public as
$$ declare m uuid; me uuid:=auth.uid(); begin
 if me is null or not is_member(p_conv) then raise 'Not allowed'; end if;
 if exists(select 1 from conversations c join blocks k on k.blocker_id in(c.a,c.b) and k.blocked_id in(c.a,c.b) where c.id=p_conv) then raise 'Messaging is blocked'; end if;
 if (select count(*) from messages where sender_id=me and created_at>now()-interval '1 minute')>=30 then raise 'Slow down a little'; end if;
 if p_path is null and coalesce(trim(p_body),'')='' then raise 'Empty message'; end if;
 if p_path is not null and (split_part(p_path,'/',1)<>me::text or exists(select 1 from media_trash where path=p_path)) then raise 'Invalid file'; end if;
 insert into messages(conversation_id,sender_id,message_type,retention,expires_at) values(p_conv,me,case when p_path is null then 'text' else 'image' end,p_retention,case when p_retention='24h' then now()+interval '24 hours' end) returning id into m;
 insert into message_content values(m,p_body,p_path); end $$;

create function open_message(p_id uuid) returns table(body text, media_path text, once boolean) language plpgsql security definer set search_path=public as
$$ declare r messages; begin
 select * into r from messages where id=p_id and (expires_at is null or expires_at>now()) for update;
 if r.id is null or auth.uid() is null or not is_member(r.conversation_id) then raise 'Not available'; end if;
 if r.retention='once' then
  if r.sender_id=auth.uid() or r.viewed_at is not null then raise 'Not available'; end if;
  update messages set viewed_at=now() where id=p_id;
  return query delete from message_content c where c.id=p_id returning c.body,c.media_path,true;
 else return query select c.body,c.media_path,false from message_content c where c.id=p_id; end if; end $$;

create function delete_account() returns void language sql security definer set search_path=public as
$$ delete from auth.users where id=auth.uid() $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('media','media',false,4194304,'{image/jpeg,image/png,image/webp}');
create policy up on storage.objects for insert to authenticated with check(bucket_id='media' and (storage.foldername(name))[1]=auth.uid()::text);
alter publication supabase_realtime add table messages;
create extension if not exists pg_cron;
select cron.schedule('expire','*/10 * * * *',$$delete from public.messages where expires_at<now()$$);
