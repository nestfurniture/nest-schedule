-- 네스트퍼니처 업데이트 16: 시공자 추가 수당
-- 시공자 화면에서 그날 일당과 함께 추가 수당(연장·야간, 주말, 식대, 교통·유류, 주차, 숙박 등)을 직접 적게 해요.
-- 적은 추가 수당은 관리자 시공자 정산 합계와 그 현장 시공 인건비에 들어가요.
-- 시공자는 지금처럼 자기 이름·자기가 적은 줄만 보고 쓰며, 그 달 지급 완료가 체크되면 일당과 함께 잠겨요.
-- 업데이트 11·13을 한 뒤에 실행하세요. Supabase → SQL Editor → New query 에 통째로 붙여넣고 Run. 여러 번 실행해도 괜찮아요.

-- 1) 그날 일당 줄에 추가 수당 목록 칸: [{"kind":"연장·야간","amount":50000,"note":"밤 10시까지"}, ...]
alter table public.crew_days add column if not exists extras jsonb not null default '[]'::jsonb;

-- 2) 칸 모양 검사: 8개까지, 금액 1원~500만원(정수), 항목 이름 1~20자, 메모 60자까지, 다른 칸은 못 넣음
create or replace function public.crew_extras_ok(x jsonb) returns boolean
language plpgsql immutable set search_path = public as $$
declare e jsonb; a numeric;
begin
  if x is null or jsonb_typeof(x) <> 'array' or jsonb_array_length(x) > 8 then return false; end if;
  for e in select v from jsonb_array_elements(x) as t(v) loop
    if jsonb_typeof(e) <> 'object' then return false; end if;
    if exists (select 1 from jsonb_object_keys(e) k where k not in ('kind', 'amount', 'note')) then return false; end if;
    if coalesce(jsonb_typeof(e->'amount'), '') <> 'number' then return false; end if;
    a := (e->'amount')::numeric;
    if a < 1 or a > 5000000 or a <> trunc(a) then return false; end if;
    if coalesce(jsonb_typeof(e->'kind'), '') <> 'string' or length(e->>'kind') not between 1 and 20 then return false; end if;
    if e ? 'note' and (jsonb_typeof(e->'note') <> 'string' or length(e->>'note') > 60) then return false; end if;
  end loop;
  return true;
end $$;

do $$ begin
  alter table public.crew_days add constraint crew_days_extras_ok check (public.crew_extras_ok(extras));
exception when duplicate_object then null; end $$;

-- 3) 권한은 그대로: 시공자는 자기 이름(사장님이 정한 이름)으로, 자기가 적은 줄만, 오늘까지의 날짜만, 지급 완료 전까지만 (업데이트 11·13 규칙)

-- 확인용
select '시공자 추가 수당 칸 준비 완료' as "결과",
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'crew_days' and column_name = 'extras') as "추가 수당 칸";
