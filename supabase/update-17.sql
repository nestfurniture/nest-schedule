-- 네스트퍼니처 업데이트 17: 직원 계정에서 계정마다 이름 적기
-- 사장님이 앱의 설정 → 내 정보 열기 → 직원 계정에서 계정마다 이름을 적을 수 있어요.
-- 그 이름은 그 사람 화면 위에 'ㅇㅇㅇ님'으로 보이고, 직원 계정 목록에도 이메일 대신 이름으로 나와요.
-- 그 사람이 내 정보에서 직접 고치는 이름과 같은 곳(로그인 계정 정보)에 저장돼요.
-- 업데이트 13만 먼저 돼 있으면 돼요(15·16과는 상관없어요).
-- Supabase → SQL Editor → New query 에 통째로 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.

-- 관리자: 계정 이름 정하기 (빈 이름이면 이름을 지움)
create or replace function public.set_account_name(p_user uuid, p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  p_name := left(btrim(regexp_replace(btrim(coalesce(p_name, '')), '님$', '')), 20);
  update auth.users
     set raw_user_meta_data = case when p_name = '' then coalesce(raw_user_meta_data, '{}'::jsonb) - 'name'
                                   else coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('name', p_name) end,
         updated_at = now()
   where id = p_user;
  if not found then return jsonb_build_object('ok', false, 'why', 'no_user'); end if;
  return jsonb_build_object('ok', true, 'name', p_name);
end $$;

revoke all on function public.set_account_name(uuid, text) from public, anon;
grant execute on function public.set_account_name(uuid, text) to authenticated, service_role;

-- 아래 결과에 '업데이트 17 완료'가 나오면 끝이에요.
select '업데이트 17 완료' as 결과;
