# 광고 A/B 검증 랜딩 (`/buyer-meeting`)

페이스북 광고 A·B의 공통 목적지. 두 광고는 같은 페이지, 같은 내용으로 연결되고 `utm_content`만 다르다.

| 광고 | 문구 | 연결 URL |
|---|---|---|
| A | 우리 브랜드에 맞는 해외 바이어, 미팅까지 보장. | `https://<도메인>/buyer-meeting?utm_source=facebook&utm_medium=paid_social&utm_campaign=buyer_validation&utm_content=ad_a` |
| B | 우리 브랜드가 직접 고른 해외 바이어, 미팅까지 보장. | `https://<도메인>/buyer-meeting?utm_source=facebook&utm_medium=paid_social&utm_campaign=buyer_validation&utm_content=ad_b` |

- 1차 지표(광고별 링크 클릭률)는 Meta 광고 관리자에서 본다. 이 페이지는 2차 지표(방문 → 신청 전환)를 저장한다.
- 페이지는 두 가치 제안(추천 매칭 / 직접 선택)을 항상 함께, 같은 비중으로 보여 준다 (`src/features/landing/content.ts`).
- 2026-12-07부터 첫 화면 제목만 광고 문구와 같다(`LP_HERO_AD_TITLES`, 광고 없이 온 방문은 기존 제목). 신청 양식은 기업명·연락처(휴대폰 또는 이메일)·희망 국가·동의 4개(입력 3칸)로 줄였다. 12-07 이전과 이후의 전환율은 나눠서 본다.

## 저장 구조 (기존 MVP 테이블과 분리)

| 테이블 | 내용 |
|---|---|
| `lp_sessions` | 방문(탭 단위) 1행. 받은 UTM 원문, 판정된 `ad_variant`(`ad_a`·`ad_b`·`other_campaign`·`direct`), 기기 유형, 유입 도메인, `is_test` |
| `lp_events` | `page_view`, `cta_click`(+위치: header·hero·process·faq·mobile_bar), `form_start`, `form_error`, `application_submitted`(서버가 기록), `section_view`(+구역: service·process·guarantee·apply·faq), `engaged`(+화면에 보인 시간: 10s·30s·60s). 위치·구역·시간은 모두 `cta_location` 열에 저장 |
| `lp_applications` | 신청 항목(12-07부터 기업명·`work_email` 또는 `contact_phone`·희망 국가, 이전 행은 담당자·직책·수출 여부 포함) + 동의 버전·일시, 신청 세션의 광고, 같은 브라우저의 첫 광고(`first_ad_variant`), 두 광고를 모두 본 경우 `cross_exposed`, `is_duplicate`/`duplicate_of`(같은 이메일 또는 정규화한 기업명), `free_email_domain`, `is_test`, `retain_until`(1년) |
| `lp_ad_summary` (view) | 광고별 세션·방문자·CTA 클릭·양식 시작·신청(테스트·중복 제외)·수출 중인 기업 신청 수 |

- 방문의 광고 구분은 그 탭의 **첫 페이지 조회 UTM**으로 고정된다.
- 테스트 데이터: `?lp_test=1`로 연 탭, localhost·Vercel preview·DEMO 모드, `example.com` 등 예약 도메인, 기업명에 ‘테스트’/‘test’. `?lp_test=0`으로 해제.
- 자동 제출(숨은 입력칸 채움, 2.5초 미만 제출)은 성공처럼 응답하고 저장하지 않는다.
- 쓰기는 서버 라우트(service role)만, 읽기는 관리자만(RLS).

## 분석 쿼리 (Supabase SQL editor)

```sql
-- 광고별 퍼널 (테스트·중복 제외)
select ad_variant, sessions, visitors, sessions_with_cta_click, sessions_started_form, applications, applications_exporting,
       round(100.0 * applications / nullif(sessions, 0), 2) as apply_rate_pct
from lp_ad_summary where ad_variant in ('ad_a', 'ad_b');

-- 신청 기업 목록
select created_at, ad_variant, first_ad_variant, cross_exposed, company_name, job_title, export_status, target_countries, free_email_domain, is_duplicate
from lp_applications where not is_test order by created_at desc;

-- 두 광고를 모두 본 방문자를 빼고 보기
select ad_variant, count(*) from lp_applications where not is_test and not is_duplicate and not cross_exposed group by 1;

-- 어디까지 읽고 나가는지 (12-07 이후, 테스트 제외)
select s.ad_variant, e.event, e.cta_location as detail, count(distinct e.session_id) as sessions
from lp_events e join lp_sessions s on s.id = e.session_id
where not s.is_test and e.event in ('section_view', 'engaged', 'cta_click', 'form_start')
group by 1, 2, 3 order by 1, 2, 4 desc;
```

## 광고 집행 전 확인 (미완료)

1. ✅ (2026-12-02) 마이그레이션 `20261202100000_landing_validation.sql`을 운영 Supabase(SQL Editor, 한 트랜잭션)에 적용. RLS·권한 확인.
2. Vercel 환경변수: `LANDING_OPERATOR_NAME`, `LANDING_CONTACT_EMAIL`, `LANDING_PRIVACY_OFFICER` (없으면 푸터·방침에 ‘준비 중’ 표시).
3. ✅ (2026-12-02) Supabase 보관 지역 = 싱가포르(ap-southeast-1). 방침에 국외 이전 고지(`LP_OVERSEAS`), 신청 양식 요약에 보관 위치 추가.
4. ‘미팅 보장’ 세부 조건(대상 국가·횟수·기간·미성사 시 조치)이 정해지면 `LP_GUARANTEE` 갱신, `LP_PRIVACY_VERSION`은 방침 문구가 바뀔 때만 올림.
5. Meta 픽셀을 쓸 경우 `NEXT_PUBLIC_META_PIXEL_ID` 설정. 방문자가 하단 안내에서 ‘동의’해야만 로드되며 PageView·Lead(신청 id)만 전송.
6. 배포 후 `?lp_test=1`로 실제 신청 1건 → `lp_applications`에 `is_test=true` 저장 확인.
