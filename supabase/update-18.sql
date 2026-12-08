-- 네스트퍼니처 업데이트 18: 시공자 계정마다 '일당 직접 입력' · '달력 보기' 켜고 끄기
-- 사장님이 앱의 설정 → 내 정보 열기 → 직원 계정에서 시공자 계정마다 정해요.
--   일당 직접 입력: 켠 계정만 시공자 화면에서 자기 일당을 적어요. 끈 계정은 일당 칸이 안 보이고, 서버에서도 막혀요
--                   (일당은 사장님이 시공자 정산에서 정한 일당 × 시공일로 계산돼요).
--   달력 보기: 켠 계정은 시공자 화면 위에 '달력'이 생겨서, 자기 시공일과 자기 AS를 한 달 달력으로 봐요.
--              다른 사람 일정은 안 보여요(서버도 지금처럼 자기 현장만 줘요).
-- 처음에는 모든 시공자 계정이 둘 다 꺼진 상태예요. 필요한 계정만 켜 주세요.
-- 업데이트 13이 먼저 돼 있어야 해요. Supabase → SQL Editor → New query 에 통째로 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.

-- 1) 계정별 켜고 끄기 칸
alter table public.staff_roles add column if not exists wage_self boolean not null default false;  -- 일당 직접 입력
alter table public.staff_roles add column if not exists cal_all boolean not null default false;    -- 달력 보기 (자기 일정만)

-- 2) 지금 로그인한 시공자 계정이 켜져 있는지
create or replace function public.my_wage_self() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select r.wage_self from public.staff_roles r where r.user_id = auth.uid() and r.role = 'crew'), false)
$$;
create or replace function public.my_cal_all() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select r.cal_all from public.staff_roles r where r.user_id = auth.uid() and r.role = 'crew'), false)
$$;

-- 3) 관리자: 로그인 계정 목록에 두 칸 추가
create or replace function public.list_accounts() returns setof jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', u.id, 'email', coalesce(u.email, ''), 'name', coalesce(u.raw_user_meta_data->>'name', ''),
    'created_at', u.created_at, 'last_in', u.last_sign_in_at,
    'admin', exists (select 1 from public.admins a where a.user_id = u.id),
    'role', coalesce(r.role, ''), 'crew', coalesce(r.crew, ''),
    'wage_self', coalesce(r.wage_self, false), 'cal_all', coalesce(r.cal_all, false))
  from auth.users u left join public.staff_roles r on r.user_id = u.id
  where public.is_admin()
  order by u.created_at
$$;

-- 4) 관리자: 시공자 계정의 두 칸 정하기
create or replace function public.set_account_perm(p_user uuid, p_wage boolean, p_cal boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  update public.staff_roles set wage_self = coalesce(p_wage, false), cal_all = coalesce(p_cal, false), updated_at = now()
   where user_id = p_user and role = 'crew';
  if not found then return jsonb_build_object('ok', false, 'why', 'not_crew'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- 5) (예전 판에 있던 전체 현장 달력 함수는 쓰지 않아요. 달력은 자기 일정만 보여요)
drop function if exists public.crew_cal();

revoke all on function public.my_wage_self() from public, anon;
revoke all on function public.my_cal_all() from public, anon;
revoke all on function public.list_accounts() from public, anon;
revoke all on function public.set_account_perm(uuid, boolean, boolean) from public, anon;
grant execute on function public.my_wage_self(), public.my_cal_all(), public.list_accounts(),
  public.set_account_perm(uuid, boolean, boolean) to authenticated, service_role;

-- 6) 일당: '일당 직접 입력'이 켜진 시공자 계정만 적고 고치고 지움 (읽기는 지금처럼 자기가 적은 것)
drop policy if exists "own add" on public.crew_days;
create policy "own add" on public.crew_days for insert to authenticated
  with check (user_id = auth.uid() and not locked and day <= (now() at time zone 'Asia/Seoul')::date
    and crew = (select public.my_crew()) and (select public.my_wage_self())
    and (job_id is null or job_id in (select public.crew_job_ids())));
drop policy if exists "own edit" on public.crew_days;
create policy "own edit" on public.crew_days for update to authenticated
  using (user_id = auth.uid() and not locked and (select public.my_wage_self()))
  with check (user_id = auth.uid() and not locked and day <= (now() at time zone 'Asia/Seoul')::date
    and crew = (select public.my_crew()) and (select public.my_wage_self())
    and (job_id is null or job_id in (select public.crew_job_ids())));
drop policy if exists "own delete" on public.crew_days;
create policy "own delete" on public.crew_days for delete to authenticated
  using (user_id = auth.uid() and not locked and (select public.my_wage_self()));

-- 아래 결과에 '업데이트 18 완료'가 나오면 끝이에요.
select '업데이트 18 완료' as 결과;
