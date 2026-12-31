-- Run once, after schema.sql
create table invite_codes(user_id uuid primary key references profiles on delete cascade, code text unique not null default upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)));
alter table invite_codes enable row level security;
create policy own_code on invite_codes for select using(user_id=auth.uid());
insert into invite_codes(user_id) select id from profiles;

create function new_code() returns trigger language plpgsql security definer set search_path=public as
$$ begin insert into invite_codes(user_id) values(new.id); return new; end $$;
create trigger on_profile_code after insert on profiles for each row execute function new_code();

create function join_code(p_code text) returns uuid language plpgsql security definer set search_path=public as
$$ declare o uuid; c uuid; me uuid:=auth.uid(); begin
 if me is null then raise 'Sign in first'; end if;
 if (select count(*) from search_hits where user_id=me and at>now()-interval '1 minute')>=10 then raise 'Too many tries. Wait a minute.'; end if;
 insert into search_hits values(me);
 select user_id into o from invite_codes where code=upper(trim(p_code));
 if o is null or o=me or exists(select 1 from blocks where (blocker_id=o and blocked_id=me) or (blocker_id=me and blocked_id=o)) then return null; end if;
 insert into conversations(a,b) values(least(me,o),greatest(me,o)) on conflict do nothing;
 select id into c from conversations where a=least(me,o) and b=greatest(me,o); return c; end $$;

-- Connecting is by code only
revoke execute on function start_chat(text) from public, anon, authenticated;
