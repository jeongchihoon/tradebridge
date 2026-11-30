# Database (Supabase PostgreSQL)

스키마: `supabase/migrations/20261130000000_init.sql` + `20261130120000_grants.sql` + `20261130200000_match_ready_profiles.sql`(회사·바이어 선택 필드, 수요·검증·피드백, 미팅 확정 시각·운영비 — **LIVE 미적용**) · 데모 카탈로그: `supabase/seed.sql` (`npm run db:seed:generate`로 생성) 또는 `npm run db:seed:live`

> 검증 상태(2026-11-30): 실제 Supabase 프로젝트에 `_init.sql` + `_grants.sql` 적용, 카탈로그 시드 로드, 로그인·미팅 요청 쓰기 확인. 정책별 RLS 세부 동작은 미검증.
>
> `20261130120000_grants.sql`: 최신 Supabase는 `public` 새 테이블에 권한을 자동 부여하지 않아 service_role도 `42501`이 납니다. service_role 전체, authenticated DML(RLS로 행 제한), anon 없음.

## 테이블

| 테이블 | 설명 | 주요 키·제약 |
|---|---|---|
| profiles | auth.users 1:1, 역할·언어·타임존, company_id / buyer_id | PK=auth.users.id, buyer_id unique, role 변경은 서버만 (트리거) |
| companies | 수출기업 프로필 | approval_status, industry(확장용) |
| company_members | 기업 다중 사용자 | PK(company_id, user_id) |
| buyers | 바이어 프로필 + 소싱 조건(price_range, moq_range, must_have …) + stats | partner/verification/approval 상태 |
| products | 제품 (images/documents = FileRef jsonb) | FK company, moq>0, unit_price>0 |
| favorites | 관심 제품 | unique(buyer_id, product_id) |
| matches | 관리자 추천 연결 / 알고리즘 결과 | score 0–100 |
| meetings | 요청 + 일정 라이프사이클, proposals jsonb, attendance | room_name unique, **활성 미팅은 기업·바이어 쌍당 1개** (partial unique index) |
| meeting_messages | 회의 채팅 | ≤2000자 |
| meeting_consents | 음성처리/자막저장/AI요약 동의 | unique(meeting_id, role) |
| transcripts | 원문·번역·정정 자막 | index(meeting_id, offset_ms) |
| glossary_terms | 전문 용어 (ko, en, aliases, avoid=오역 패턴) | unique lower(en) |
| meeting_glossaries | 미팅별 용어 스냅샷 | unique(meeting_id) |
| translation_issues | 오류 후보 | FK transcripts |
| extracted_trade_terms | 거래조건 후보 + 양측 확인 | unique(meeting_id, field, value) |
| meeting_summaries | 회의록 (ko/en 항목 + segment id 출처) | unique(meeting_id) |
| deals | 거래 | CLOSED → closed_reason 필수, ORDER_CONFIRMED → 양측 확인 필수 (CHECK) |
| deal_activities | 상태 변경·메모·파일 이력 | |
| tasks | 후속 업무 | deal 또는 meeting 필수 |
| sample_requests / quotation_requests | 샘플·견적 요청 | 상태 CHECK |
| rewards | 미팅 참여 보상 | unique(meeting_id), PAID → 참조번호·지급일 필수 |
| notifications | 인앱 알림 + 이메일 상태 | index(recipient_role, recipient_id, created_at) |
| platform_settings | 매칭 가중치·보상 정책 (단일 행 'global') | |
| usage_logs | API 사용량 (일일 상한 계산) | |
| audit_logs | 관리자 감사 로그 | |
| buyer_demands | 바이어 현재 구매 수요 (`20261130200000`) | status ACTIVE/PAUSED/CLOSED, last_confirmed_at |
| verification_records | 항목별 검증 상태·출처·확인일·증빙 (`20261130200000`) | unique(subject_type, subject_id, item), 쓰기는 서버만 |
| meeting_feedback | 미팅 후 피드백 (`20261130200000`) | unique(meeting_id, role), 점수 1–5 |

모든 테이블: `created_at`, `updated_at`(트리거로 자동 갱신).

### 원 명세 대비 통합
| 명세 테이블 | 구현 |
|---|---|
| meeting_requests + meetings | `meetings` 한 테이블 (요청~완료 라이프사이클), 시간 제안은 `proposals` jsonb |
| meeting_participants | 당사자 = 기업 멤버 + 바이어 본인 (`is_meeting_party()`), 참석은 `meetings.attendance` |
| buyer_preferences | `buyers`의 소싱 조건 컬럼 |
| product_images / documents | `products.images` / `products.documents` (FileRef jsonb) + Storage 객체 |

## 주요 관계
```
auth.users 1─1 profiles ─┬─ companies 1─* products 1─* favorites *─1 buyers
                         │      │                                     │
                         │      └──* meetings *───────────────────────┘
                         │              ├─* transcripts ─* translation_issues
                         │              ├─* extracted_trade_terms, meeting_messages, meeting_consents
                         │              ├─1 meeting_summaries, meeting_glossaries, rewards
                         │      deals (company, buyer) ─* deal_activities, tasks, sample_requests, quotation_requests
                         └─ buyers
```

## 데이터 접근 정책 (RLS)

모든 테이블에 RLS가 켜져 있습니다. 애플리케이션 서버는 **서비스 레이어에서 권한을 검사한 뒤** service role로 쓰기를 수행하며, RLS는 publishable key로 PostgREST에 직접 접근하는 경우를 막는 방어선입니다.

| 데이터 | 조회 가능 |
|---|---|
| profiles | 본인, 관리자 |
| companies / buyers | 승인된 항목은 로그인 사용자 전체, 미승인은 본인·관리자 |
| products (공개 정보) | `is_public` + 승인된 기업 → 로그인 사용자 전체 |
| products (비공개) | 소유 기업, 관리자 |
| meetings, chat, consents, summaries | 미팅 당사자, 관리자 |
| transcripts, issues, extracted terms, meeting glossary | **미팅 당사자만** |
| deals, activities, tasks, samples, quotes (비공개 거래 정보) | 거래 당사자, 관리자 |
| rewards | 해당 바이어, 관리자 |
| notifications | 수신자 |
| usage_logs, audit_logs | 관리자 |
| glossary_terms, platform_settings | 로그인 사용자 (쓰기는 서버만) |

헬퍼 함수(security definer): `is_admin()`, `my_company_ids()`, `my_buyer_id()`, `is_party(company, buyer)`, `is_meeting_party(meeting)`.

쓰기 정책: profiles(본인, 단 role/company/buyer 변경 불가), companies·buyers(본인 프로필), products(소유 기업), favorites(본인), notifications(읽음 처리). 그 외 쓰기는 서버만.

## Storage
- `tradebridge-files` (private): 인증서·카탈로그 등 문서, signed URL(7일)로 제공
- `tradebridge-files-public` (public): 제품 이미지·로고
- 업로드는 `/api/uploads`(서버)만, MIME 화이트리스트 + 10MB 제한. 경로는 `<owner>/<kind>s/<uuid>.<ext>`.

## 마이그레이션 규칙
- 새 변경은 새 파일: `supabase/migrations/YYYYMMDDHHMMSS_<snake_name>.sql`. 기존 파일 수정 금지.
- `src/types/domain.ts`와 컬럼(snake_case) 일치 유지. jsonb 내부 키는 camelCase.
- 새 테이블은 RLS 활성화 + 정책 + `updated_at` 트리거 필수.
- 적용: `supabase db push` (또는 SQL Editor). 로컬 개발은 `supabase start`로 로컬 스택 사용 가능.
