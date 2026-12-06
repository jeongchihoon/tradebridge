# Roadmap & 상태

기준일 2026-11-30. ✅ = 실제 실행으로 검증, ⚠️ = 추가 실행 검증 필요, ⬜ = 미구현.

사용자의 최신 우선순위와 미처리 요청, 실행 근거와 기술적 결정은 로컬 공통 메모리 `.agent-memory/`(PROJECT_MEMORY.md·WORK_LOG.md)를 함께 확인한다. 요청 메시지 번역과 로컬 임시 두 역할 로그인은 LIVE로 확인했다. 한글 조합 보존과 명시적 복구는 E2E로 확인했으며 실제 OS 입력기로 원인 확인은 남았다. MVP와 실제 AI 통역 검증을 우선한다.

## 1. 구현 및 검증 완료 (DEMO, 실제 브라우저/테스트로 확인)
- ✅ 공개 홈페이지(ko/en), DEMO 역할 로그인, 탭별 역할 분리, 데모 데이터 초기화
- ✅ (2026-12-04) 바이어 가입 3단계(회사·판매처·찾는 제품) 후 홈. 브랜드 탐색은 메뉴에서 원할 때. DEMO E2E 확인
- ✅ (2026-12-04) 회사·담당자 확인: 국세청 사업자 조회·회사 메일 코드·서류 대체, 미팅 신청 전 확인(`docs/VERIFICATION.md`). DEMO 자동 검사 통과. ⚠️ LIVE 조회·메일·마이그레이션 미검증
- ✅ (2026-12-04) 원클릭 DEMO 체험: 진행 중인 거래(기업/바이어) · 처음부터(새 기업/새 바이어) 버튼, `/login?demo=…` 바로가기, 앱 상단 체험 메뉴. DEMO E2E 24개로 확인. 실제 AI 통역·LIVE 결제는 별도 검증
- ✅ 수출기업: 대시보드(저장 데이터 기반 수치·차트), 기업 프로필(RHF+Zod), 제품 등록/수정/삭제/검색, 이미지·서류 업로드(로컬 미리보기)
- ✅ 바이어 탐색: 8개 필터, 카드/테이블, 규칙 기반 점수·추천 이유·데이터 충족도, 바이어 상세(점수 구성 막대)
- ✅ 바이어: 대시보드, 제품 탐색(필터·정렬), 관심 제품, 제품 상세, 견적·샘플 요청, 프로필, 보상 내역
- ✅ 미팅: 요청(다중 시간 제안, UTC 저장·타임존 표시), 수락/거절/재제안/확정/취소/노쇼, 응답 기한 만료 + 대체 바이어 추천, 리마인더
- ✅ 화상회의 DEMO: 입장 전 장치 설정, 로컬 카메라 미리보기(Playwright 가짜 장치로 확인), 시뮬레이션 상대 표시, 음소거/카메라/화면공유/자막/볼륨 분리/종료, 채팅, 제품 자료, 메모
- ✅ 통역 DEMO: 한↔영 시나리오 스트리밍 자막, 브라우저 TTS 번역음(볼륨 조절), 상태 표시
- ✅ 검증: 수치 자릿수(1,500↔15,000), 단위(4주↔4 days), 용어 오역 정정(disease grass→Centella Asiatica), 통화·인코텀즈·날짜
- ✅ 거래조건 추출(원문 기준) + 양측 확인, AI 회의록(규칙 기반, ko/en, 출처 링크, 수정 시 승인 초기화, 양측 승인)
- ✅ 미팅 후 AI 비서: 보유 자료·제품 단가·바이어 가능 시간을 알고 다음 할 일 제안(DEMO 규칙 / LIVE OpenAI 도구 호출). 바이어에게 나가는 일은 확인 후 실행, 사람만 할 수 있는 일은 체크리스트로 상기. LIVE 마이그레이션·배포 완료(2026-12-01), LIVE 합성 미팅으로 보내기·바이어 수신·답장까지 확인, 사람 미팅은 미확인, 종류별 자동 전송 옵션·대화창 수정은 다음 단계
- ✅ 미팅 후 메시지·답장 자동 번역(기업 한국어 ↔ 바이어 언어, 원문 보기). LIVE 확인 2026-12-01
- ✅ 바이어 화면 일본어(화면 문구·알림·가이드·AI 도우미, 일본식 날짜·글꼴·줄바꿈). 2026-12-01 자동 검사·로컬 화면 확인. ⚠️ 원어민 검수, 저장된 회의록·상품 설명의 일본어 표시, 통역 한↔영 외 언어는 남음
- ✅ 거래: Kanban(드래그·선택)/리스트, 상세(조건·견적 응답·샘플 발송·이력·업무·파일), 양측 확인 주문 확정
- ✅ 알림 센터(읽음 저장, 이메일 SIMULATED 표시)
- ✅ 관리자: 운영 지표(분자/분모/정의), 승인·검증·협력 상태, 제품 숨김/삭제, 수동 추천 연결, 미팅 관리, 보상 승인·지급 기록, 용어 사전 CRUD, 가중치·보상 정책, 연동 상태, 감사 로그
- ✅ LIVE 모드 키 미설정 시: 배너 + `503 NOT_CONFIGURED`, 가짜 데이터 미사용, 비밀 키 클라이언트 번들 미포함
- ✅ 테스트: Vitest 117개, Playwright E2E 6개(전체 흐름, 초기화, 모바일/데스크톱 레이아웃, 안내 영상과 자막), lint·typecheck·build
- ✅ 요청 메시지의 국가별 기본 번역과 언어 선택, 원문 보존. LIVE 일본어·프랑스어 번역 확인
- ✅ 로컬 임시 두 역할 로그인과 실제 Supabase 쿠키 세션. 무인증·비당사자 번역 차단 확인
- ⚠️ 한글 입력 조합 보존·수동 조합 복구는 E2E 확인. 실제 OS 입력기 자모 분리 원인은 추가 확인
- ✅ 안내 영상 4편: 제품 등록, 미팅 요청, 화상회의와 AI 통역, 회의록 승인. DEMO 화면 녹화에 한국어·영어 자막 제공

## 2. 외부 서비스 연결 후 테스트할 기능

2026-11-30 LIVE 확인 완료(✅): 키 5종 API 호출, 마이그레이션 적용(`_grants.sql` 추가 필요했음), 카탈로그 시드, 이메일·비밀번호 로그인 → `/api/me` → 대시보드·매칭, 미팅 요청 저장 + 알림 생성, publishable key 직접 조회 차단.
LIVE 진행 상황과 남은 확인 항목입니다.

| 기능 | 코드 위치 | 확인할 것 |
|---|---|---|
| 회사·담당자 확인(2026-12-04 로컬) | `features/verification`, `services/verify.ts`, `server/business-registry.ts`, migration `20261205090000_company_verification.sql` | ✅ DEMO 자동 검사·브라우저. 2026-12-05: 바이어 국가별 등록번호(이름·형식·체크 숫자, `features/verification/schemes.ts`), 프랑스 SIREN·영국 Companies House 자동 조회 추가, 바이어 미팅 수락 전 회사 확인. ⚠️ `NTS_SERVICE_KEY` 발급 후 국세청 실제 조회, VIES·GLEIF·Companies House(`COMPANIES_HOUSE_API_KEY`) 실제 호출(프랑스는 실제 응답 필드만 확인), Resend 코드 메일, Supabase 이메일 확인 켜짐. 마이그레이션은 운영 DB 적용·RLS 확인 완료(2026-12-06) |
| 미팅 상품+사전 번역 채팅, 샘플·시험 주문 구분(2026-12-04 로컬 구현) | `services/meetings.ts`, `features/meetings`, `features/matching/order-quantity.ts`, migration `20261204150000_meeting_bundle_trial_orders.sql` | ✅ DEMO: `npm run check`(Vitest 173개)·Playwright E2E 22개·사용법 캡처 4개·제품 화면 캡처 1개 통과. 결제 대기 전 상대 차단·관리자 확인·사전 채팅, 샘플/시험/일반 MOQ 분리를 자동 검사. 운영 DB 적용 완료(2026-12-06, 원본 파일은 운영 DB에 이미 있는 제약 이름과 겹쳐 실패 → 같은 내용에 제약 이름만 바꾼 `20261206120000_meeting_bundle_trial_orders_apply.sql`로 적용).  ⚠️ 실제 결제사/요금/외부 입금 확인·LIVE 채팅 번역·실제 사용자 시험은 미검증 |
| 온보딩 다중 제품 등록(2026-12-04, `feature/graphite-experience`) | `features/onboarding/seller-steps.tsx`, `step-kit.tsx` | ✅ DEMO: 제품 2개 연속 저장, 저장 후 나가기·재진입, 등록 목록, 빈 폼에서 다음 단계 진행, 320·390·1440px 넘침 없음. `npm run check` Vitest 168개·Playwright E2E 21개 통과. 2026-12-04 기존 Vercel production 배포 READY(`13865f6`); 공개 페이지 200·비로그인 온보딩 API 401. ⚠️ 로그인 후 LIVE 신규 계정의 다중 제품 저장은 미검증. 기존 `products.create/update` 사용, DB 변경 없음 |
| Blue Gunmetal 색·사진 겹쳐 쌓기(2026-12-05, `feature/graphite-experience`) | `app/globals.css`, `features/brand/{photos.ts,visuals.tsx,brand-panel.tsx}`, `app/page.tsx`, `scripts/import-photo.mjs`, `docs/PHOTO_BRIEF.md` | ✅ DEMO 자동 검사(Vitest 207, E2E 31, 글자 대비 픽셀 측정). ⚠️ 사진 49칸 중 사용자 제작 사진 0칸 반영(임시 Unsplash), 운영 배포·push 없음 |
| Matte Porcelain & Charcoal 색(2026-12-06, `feature/graphite-experience`) | `app/globals.css`, `config/brand.ts`, `components/ui/*`·`app-shell.tsx`·`features/brand/*` 등 색 이름만 | ✅ DEMO 자동 검사·전후 화면 비교(배치 변화 없음). 운영 배포·push 없음 |
| 글로벌 타이포그래피(2026-12-06, `feature/graphite-experience`) | `app/globals.css`(타이포그래피 토큰), `app/layout.tsx`(Manrope), `app/tb-display-kr.css`, `public/fonts/tb-display-kr`, `scripts/split-display-kr.py`, `app/page.tsx`(섹션 제목 굵기 토큰) | ✅ DEMO 자동 검사·전후 화면 비교(페이지 높이 변화 0). 운영 배포·push 없음 |
| 바이어 미팅 요청 받기 스위치(2026-12-06, `feature/graphite-experience`) | `features/meetings/meeting-list.tsx`(TakingRequests), `features/onboarding/buyer-steps.tsx`(가입 마지막 단계), op `buyers.setAcceptingMeetings`, `services/catalog.ts` | ✅ DEMO 자동 검사(서비스·E2E). LIVE 실제 계정 미확인 |
| 바이어 전용 체험 페이지(2026-12-06, `feature/graphite-experience`) | `app/for-buyers/page.tsx`, `features/buyer-trial/buyer-trial-page.tsx`, `lib/demo/store.ts`(scope), `app-providers.tsx`(demoScope·exitHref), `app-shell.tsx`, `mode-banner.tsx`, `proxy.ts`(영어 고정) | ✅ DEMO 자동 검사(E2E `buyer-trial.spec.ts`). LIVE에서는 404 |
| 바이어에게 보낼 두 사이트 정리(2026-12-06) | `lib/repositories/hide-demo.ts`, `lib/server/context.ts`, `lib/demo/{seed,translations,scenario}.ts`, `features/matching/viewer-labels.ts`, `features/rewards/rewards-view.tsx`, `features/video/room.tsx`, `features/summaries/rules.ts`, `features/translation/extract.ts` | ✅ 단위 테스트(`tests/hide-demo.test.ts`, `tests/buyer-view.test.ts`) |
| Graphite 인증·온보딩(2026-12-03, `feature/graphite-experience`) | `features/auth`, `features/brand`, `features/onboarding`, `features/brand/visuals.tsx` | ✅ DEMO 자동 검사: 인증 화면 미리보기·가입 입력 검증(발송 없음), 320~1920px 가로 넘침, 제품 기본값 제거·미리보기·저장 후 재진입. 2026-12-04 오른쪽 패널·첫 화면 그림을 캡처 사진에서 코드로 그린 예시 화면(보는 사람 언어, 가상 데이터)으로 교체, 문장은 구절 단위로만 줄바꿈. `npm run check` Vitest 168개, Playwright E2E 20개(1440/390 시각 회귀·키보드·접근성 포함) 통과. 2026-12-04 운영 배포 READY·새 로그인 문구 HTTP 확인. ⚠️ LIVE 실제 가입·메일·재설정·두 사람 통역 청취는 미검증. 운영 DB 변경 없음. 로컬 초안의 다른 기기 동기화는 서버 초안 저장 설계 필요 |
| Supabase 가입(이메일 확인)/세션 갱신 — 로그인은 ✅ | `features/auth`, `components/providers`, `src/proxy.ts` | 이메일 확인 → 프로필 트리거 → `/api/me` |
| 온보딩(기업/바이어 생성) | `/app/onboarding`, ops `companies.create`, `buyers.create`, `onboarding.get/save`, `saved.list/toggle` | ✅ (2026-11-30, 이전 3단계) Supabase의 미등록 계정으로 확인. 2026-12-02 셀러·바이어 6단계로 개편: DEMO만 확인. 2026-12-04 운영 DB의 `onboarding_progress`·`saved_partners` 읽기 전용 조회 HTTP 200(마이그레이션 전체·RLS 정책 적용 여부는 미확인). ⚠️ LIVE 실제 신규 계정의 6단계·이어하기·저장한 상대 확인 필요. 2026-12-03 화면 재작성(전용 상단바·실시간 미리보기·미팅 요청 최종 확인): DEMO 브라우저 확인 |
| Supabase 리포지토리·RLS | `lib/repositories/supabase.ts`, migration | jsonb/배열 매핑, 정책별 접근 차단 |
| Storage 업로드 | `/api/uploads` | 버킷 생성, 서명 URL |
| LiveKit 1:1 | `features/video/livekit-provider.ts`, `/api/livekit/token` | ✅ 두 Chromium 세션에서 상대 영상·원음 재생. ⚠️ 실제 장치, 화면 공유, 채팅은 별도 확인 |
| OpenAI 실시간 통역 | `features/translation/openai-provider.ts`, `/api/translation/session` | ✅ WebRTC `delta`, 한↔영 번역음과 저장 자막. 재현된 수량·금액 오류에 대한 경고와 정상 기간·금액의 비교를 확인. ⚠️ 번역 정확도, 실제 장치 청취, 다양한 환경의 지연 확인은 [수동 확인 절차](LIVE-INTERPRETATION.md) 참조 |
| 화장품 전문 통역 | `translation/specialist-provider.ts`, `/api/translation/specialist/*` | 용어집은 번역 단계에만 전달하고 ASR에는 단어 목록을 보내지 않음. 반복 목록 오인식 차단은 production 미팅 화면에서 확인. 자막·대본 저장은 해당 번역음 재생 시작에 맞추고 번역음은 순서 재생, 다음 음성은 미리 준비. 동기화 변경 후 `npm run check` 통과(Vitest 95개). ⚠️ 새 사람 발화에서 자막·번역음 동기화, 실제 청취와 전체 지연은 미확인 |
| OpenAI 회의록 | `lib/openai/summary-provider.ts` | ✅ 테스트 미팅 종료 후 저장한 자막으로 실제 OpenAI 회의록 생성 및 두 계정에서 양측 승인 확인 |
| Resend | `lib/providers/resend.ts` | 발송 API ✅. 도메인 인증 전에는 계정 소유자에게만 발송 가능 → 도메인 인증 후 ko/en 템플릿 확인 |
| Vercel Cron | `/api/cron/sweep`, `vercel.json` | `CRON_SECRET` |
| 광고 A/B 검증 랜딩 `/buyer-meeting` | `features/landing`, `/api/landing/*`, migration `20261202100000` | 마이그레이션 적용 → 실제 신청 1건(`?lp_test=1`)이 `lp_applications`에 `is_test=true`로 저장되는지, `lp_ad_summary` 집계, `LANDING_*` 연락처 표시, 픽셀 ID 설정 시 동의 후에만 `fbevents.js` 로드 |

## 3. 추가 개발 필요 (⬜)
- (2026-11-30 Claude Code, 브랜치 `feature/match-ready-profiles`) 신규 지침의 최소 입력·AI 자동 등록·항목별 검증·현재 구매 수요·양방향 매칭·운영 지표는 구현됨. **2026-11-30 Claude Code 기록상 LIVE 마이그레이션 적용·기본 서비스 확인 및 배포됨.** 남은 것: 검증 요청 이메일 알림, 수요 재확인 리마인더(cron), 재주선 횟수 한도 자동 적용(정책 값이 정해진 뒤), 제외 범위(견적·샘플·거래) 화면 비중 조정 여부는 사용자 결정.
2. 비밀번호 재설정, 회사 멤버 초대(`company_members`)
3. 실시간 반영(Supabase Realtime)으로 폴링 대체
4. 이메일 알림 수신 설정, 다이제스트
5. 바이어 응답 보장/미팅 보장 운영 기능(실제 협력 약정 확보 후)
6. 전문 통역(ASR → 용어집 번역 → TTS)은 구현됨. ASR 용어목록 유출은 production 미팅 화면에서 숨김을 확인. 2026-11-30 자막을 해당 TTS 재생 시작에 맞추고 순차 재생하도록 수정, 자동 검사 통과. 수정 이후 사람 발화에 동기화가 맞는지 검증하고, 빠른 모드와 정확도·지연을 비교할 것
7. 회의 중 실시간 거래조건 패널 자동 하이라이트, 통역 정정 자막 상대방 동기화
8. 산업 확장(식품·패션·생활용품): `industry` 컬럼과 카테고리 설정 분리
9. 미팅 1건에 사전 번역 채팅을 묶는 MVP 결제 상태는 로컬 구현. 실제 온라인 결제·요금 확정·해외송금·전자계약·물류·통관 연동은 아직 없음
10. OBSIDIAN 디자인(2026-12-03, 로컬 검증·미배포): 메시지·미팅 상세·화상회의실 세부 재디자인, 1920 전체 점검, 실제 휴대폰·reduced-motion 실제 설정 확인, 사용법 투어 재캡처(`npm run build && npm run guides:capture`), LIVE 실제 가입 후 설정 흐름 확인
11. Graphite 온보딩 초안(제안, 미구현·미적용): 현재 미완성 입력은 사용자별 브라우저에만 임시 저장된다. 다른 기기에서도 이어가려면 `onboarding_progress`에 사용자 소유 `draft jsonb` 컬럼을 새 마이그레이션으로 추가하고, 기존 RLS·권한·`updated_at` 트리거를 검토한 뒤 서비스의 `onboarding.save/get`에서 크기·허용 필드를 검증해 저장해야 한다. 운영 DB 적용은 별도 결정 후 진행한다. 가입 전 정식 이용약관·개인정보처리방침, Supabase Redirect URL·PKCE 이메일 템플릿·커스텀 SMTP 설정도 확인이 필요하다.

## 4. 개선 우선순위
0. (P0, 유료화 전) 호스팅 임시 로그인 닫기, Supabase 이메일 로그인·메일 설정 확인, 결제 시점·가격·환불 규칙 결정, 사업체 존재/담당자 소속 확인 분리 — 상세 `docs/LAUNCH_READINESS.md`
1. (P0) LIVE 나머지 스모크 테스트(§2: 실제 장치로 화상회의·통역, 가입 이메일 확인·업로드) → 발견 이슈 수정
3. (P1) Supabase 쿼리 필터를 DB로 이동(현재 일부 목록은 서버 메모리 필터링, 2,000행 제한)
4. (P1) 통역 지연·정확도 계측 대시보드 (`usage_logs` + 세그먼트 타이밍)
5. (P2) 용어 사전 다국어 확장, 미팅별 사용자 정의 용어 추가 UI
6. (P2) 접근성 감사(스크린리더 실사용 점검), 다크 모드
