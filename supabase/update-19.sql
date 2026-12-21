-- 네스트퍼니처 업데이트 19: 직책별 투두리스트 (대표 포함)
-- 직책마다 할 일 목록이 하나씩 생기고, 적은 할 일은 서버에 저장돼서 어느 기기에서 열어도 같아요.
--   대표(관리자): 모든 직책의 목록을 보고 적고 고치고 지워요.
--   직원·시공자: 자기 직책 목록을 보고 적고 완료 체크해요. 다른 직책에 할 일을 부탁할 수도 있고, 부탁한 일은 끝났는지 볼 수 있어요.
--   지우기는 대표와, 그 할 일을 적은 사람만 해요.
-- 직책은 앱의 설정 → 내 정보 열기 → 직원 계정에서 계정마다 적어요 (비워 두면 사무실 직원 = '사무실', 시공자 = '시공자').
-- 처음 실행할 때만: '일당 직접 입력'이나 '달력 보기'가 켜진 시공자 계정은 직책을 '시공팀장'으로 적어 둬요.
-- 업데이트 13과 18이 먼저 돼 있어야 해요. Supabase → SQL Editor → New query 에 통째로 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.

do $$ begin
  if to_regclass('public.staff_roles') is null then
    raise exception '업데이트 13을 먼저 실행해 주세요 (staff_roles 표가 없어요)';
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'staff_roles' and column_name = 'wage_self') then
    raise exception '업데이트 18을 먼저 실행해 주세요 (staff_roles.wage_self 칸이 없어요)';
  end if;
end $$;

-- 1) 계정마다 직책 (빈칸이면 사무실 직원 = 사무실, 시공자 = 시공자)
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'staff_roles' and column_name = 'title') then
    alter table public.staff_roles add column title text not null default '' check (length(title) <= 20);
    update public.staff_roles set title = '시공팀장' where role = 'crew' and (wage_self or cal_all);
  end if;
end $$;

-- 2) 지금 로그인한 계정의 직책 (관리자 = 대표, 아직 쓰임을 안 정한 계정 = 없음)
create or replace function public.my_pos() returns text
language sql stable security definer set search_path = public as $$
  select case when public.is_admin() then '대표'
    else (select coalesce(nullif(btrim(r.title), ''), case r.role when 'office' then '사무실' else '시공자' end)
          from public.staff_roles r where r.user_id = auth.uid() and r.role in ('office', 'crew')) end
$$;

-- 3) 직책 목록 (대표 → 사무실 쪽 → 시공 쪽), 직책마다 계정 수. 쓰임이 정해진 계정만 부를 수 있어요
create or replace function public.todo_roles() returns setof jsonb
language sql stable security definer set search_path = public as $$
  with p as (
    select '대표'::text as pos, 0 as ord, (select count(*) from public.admins)::int as n
    union all
    select coalesce(nullif(btrim(r.title), ''), case r.role when 'office' then '사무실' else '시공자' end),
           case r.role when 'office' then 1 else 2 end, 1
    from public.staff_roles r where r.role in ('office', 'crew')
  )
  select jsonb_build_object('pos', pos, 'n', sum(n)::int)
  from p
  where public.my_pos() is not null
  group by pos
  order by min(ord), pos
$$;

-- 4) 관리자: 로그인 계정 목록에 직책 추가 (업데이트 18 칸은 그대로)
create or replace function public.list_accounts() returns setof jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', u.id, 'email', coalesce(u.email, ''), 'name', coalesce(u.raw_user_meta_data->>'name', ''),
    'created_at', u.created_at, 'last_in', u.last_sign_in_at,
    'admin', exists (select 1 from public.admins a where a.user_id = u.id),
    'role', coalesce(r.role, ''), 'crew', coalesce(r.crew, ''),
    'wage_self', coalesce(r.wage_self, false), 'cal_all', coalesce(r.cal_all, false),
    'title', coalesce(r.title, ''))
  from auth.users u left join public.staff_roles r on r.user_id = u.id
  where public.is_admin()
  order by u.created_at
$$;

-- 5) 관리자: 계정 직책 정하기 ('' = 기본값으로). 관리자 계정은 언제나 대표
create or replace function public.set_account_title(p_user uuid, p_title text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v text := left(btrim(regexp_replace(coalesce(p_title, ''), '\s+', ' ', 'g')), 20);
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if exists (select 1 from public.admins where user_id = p_user) then return jsonb_build_object('ok', false, 'why', 'admin'); end if;
  if v = '대표' then return jsonb_build_object('ok', false, 'why', 'boss'); end if;
  update public.staff_roles set title = v, updated_at = now() where user_id = p_user;
  if not found then return jsonb_build_object('ok', false, 'why', 'no_role'); end if;
  return jsonb_build_object('ok', true, 'title', v);
end $$;

-- 6) 할 일 표
create table if not exists public.todos (
  id uuid primary key default gen_random_uuid(),
  pos text not null check (length(btrim(pos)) between 1 and 20),        -- 어느 직책 목록인지 (대표, 사무실, 시공팀장 …)
  body text not null check (length(btrim(body)) between 1 and 200),     -- 할 일
  note text not null default '' check (length(note) <= 2000),           -- 메모
  due date,                                                             -- 언제까지 (없어도 됨)
  job_id uuid references public.jobs(id) on delete set null,            -- 관련 현장 (없어도 됨)
  job_name text not null default '' check (length(job_name) <= 100),
  done boolean not null default false,
  done_at timestamptz,
  done_by text not null default '',
  created_by uuid default auth.uid(),
  created_name text not null default '',
  created_pos text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists todos_pos_done on public.todos (pos, done);
create index if not exists todos_created_by on public.todos (created_by);

-- 누가 적었는지 · 누가 끝냈는지는 서버가 채워요 (앱에서 바꿀 수 없음)
create or replace function public.todo_stamp() returns trigger
language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  select coalesce(nullif(btrim(u.raw_user_meta_data->>'name'), ''), split_part(coalesce(u.email, ''), '@', 1))
    into nm from auth.users u where u.id = auth.uid();
  nm := left(coalesce(nm, ''), 40);
  new.pos := btrim(new.pos);
  new.body := btrim(new.body);
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_name := nm;
    new.created_pos := coalesce(public.my_pos(), '');
    new.created_at := now();
  else
    new.created_by := old.created_by;
    new.created_name := old.created_name;
    new.created_pos := old.created_pos;
    new.created_at := old.created_at;
  end if;
  if not new.done then
    new.done_at := null; new.done_by := '';
  elsif tg_op = 'INSERT' or not old.done then
    new.done_at := now(); new.done_by := nm;
  else
    new.done_at := old.done_at; new.done_by := old.done_by;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists todo_stamp on public.todos;
create trigger todo_stamp before insert or update on public.todos for each row execute function public.todo_stamp();

revoke all on function public.my_pos() from public, anon;
revoke all on function public.todo_roles() from public, anon;
revoke all on function public.list_accounts() from public, anon;
revoke all on function public.set_account_title(uuid, text) from public, anon;
revoke all on function public.todo_stamp() from public, anon;
grant execute on function public.my_pos(), public.todo_roles(), public.list_accounts(),
  public.set_account_title(uuid, text) to authenticated, service_role;

-- 7) 누가 무엇을 보나: 대표는 전부, 나머지는 자기 직책 목록 + 자기가 적은(부탁한) 일
alter table public.todos enable row level security;
drop policy if exists "todo read" on public.todos;
create policy "todo read" on public.todos for select to authenticated
  using ((select public.is_admin()) or pos = (select public.my_pos()) or created_by = auth.uid());
drop policy if exists "todo add" on public.todos;
create policy "todo add" on public.todos for insert to authenticated
  with check ((select public.my_pos()) is not null
    and (job_id is null or (select public.is_office()) or job_id in (select public.crew_job_ids())));
drop policy if exists "todo edit" on public.todos;
create policy "todo edit" on public.todos for update to authenticated
  using ((select public.is_admin()) or pos = (select public.my_pos()) or created_by = auth.uid())
  with check (((select public.is_admin()) or pos = (select public.my_pos()) or created_by = auth.uid())
    and (job_id is null or (select public.is_office()) or job_id in (select public.crew_job_ids())));
drop policy if exists "todo delete" on public.todos;
create policy "todo delete" on public.todos for delete to authenticated
  using ((select public.is_admin()) or created_by = auth.uid());
grant select, insert, update, delete on public.todos to authenticated;

-- 8) 다른 기기에서 적거나 체크하면 바로 보이게
do $$ begin
  alter publication supabase_realtime add table public.todos;
exception when duplicate_object then null; end $$;

-- 아래 표에 계정마다 직책이 나와요. 다르면 앱 설정 → 내 정보 열기 → 직원 계정에서 고쳐요.
select '업데이트 19 완료' as 결과, r.email as 계정,
  case r.role when 'office' then '사무실 직원' else '시공자 · ' || r.crew end as 쓰임,
  coalesce(nullif(btrim(r.title), ''), case r.role when 'office' then '사무실' else '시공자' end) as 직책
from public.staff_roles r
union all
select '업데이트 19 완료', coalesce(u.email, ''), '관리자', '대표'
from public.admins a join auth.users u on u.id = a.user_id
order by 4, 2;
