# Roadmap & 상태

기준일 2026-11-30. ✅ = 실제 실행으로 검증, ⚠️ = 코드 작성됨·키 없음으로 미검증, ⬜ = 미구현.

## 1. 구현 및 검증 완료 (DEMO, 실제 브라우저/테스트로 확인)
- ✅ 공개 홈페이지(ko/en), DEMO 역할 로그인, 탭별 역할 분리, 데모 데이터 초기화
- ✅ 수출기업: 대시보드(저장 데이터 기반 수치·차트), 기업 프로필(RHF+Zod), 제품 등록/수정/삭제/검색, 이미지·서류 업로드(로컬 미리보기)
- ✅ 바이어 탐색: 8개 필터, 카드/테이블, 규칙 기반 점수·추천 이유·데이터 충족도, 바이어 상세(점수 구성 막대)
- ✅ 바이어: 대시보드, 제품 탐색(필터·정렬), 관심 제품, 제품 상세, 견적·샘플 요청, 프로필, 보상 내역
- ✅ 미팅: 요청(다중 시간 제안, UTC 저장·타임존 표시), 수락/거절/재제안/확정/취소/노쇼, 응답 기한 만료 + 대체 바이어 추천, 리마인더
- ✅ 화상회의 DEMO: 입장 전 장치 설정, 로컬 카메라 미리보기(Playwright 가짜 장치로 확인), 시뮬레이션 상대 표시, 음소거/카메라/화면공유/자막/볼륨 분리/종료, 채팅, 제품 자료, 메모
- ✅ 통역 DEMO: 한↔영 시나리오 스트리밍 자막, 브라우저 TTS 번역음(볼륨 조절), 상태 표시
- ✅ 검증: 수치 자릿수(1,500↔15,000), 단위(4주↔4 days), 용어 오역 정정(disease grass→Centella Asiatica), 통화·인코텀즈·날짜
- ✅ 거래조건 추출(원문 기준) + 양측 확인, AI 회의록(규칙 기반, ko/en, 출처 링크, 수정 시 승인 초기화, 양측 승인)
- ✅ 거래: Kanban(드래그·선택)/리스트, 상세(조건·견적 응답·샘플 발송·이력·업무·파일), 양측 확인 주문 확정
- ✅ 알림 센터(읽음 저장, 이메일 SIMULATED 표시)
- ✅ 관리자: 운영 지표(분자/분모/정의), 승인·검증·협력 상태, 제품 숨김/삭제, 수동 추천 연결, 미팅 관리, 보상 승인·지급 기록, 용어 사전 CRUD, 가중치·보상 정책, 연동 상태, 감사 로그
- ✅ LIVE 모드 키 미설정 시: 배너 + `503 NOT_CONFIGURED`, 가짜 데이터 미사용, 비밀 키 클라이언트 번들 미포함
- ✅ 테스트: Vitest 36개, Playwright E2E 4개(전체 흐름, 초기화, 모바일/데스크톱 레이아웃), lint·typecheck·build

## 2. 외부 서비스 연결 후 테스트할 기능 (⚠️)
| 기능 | 코드 위치 | 확인할 것 |
|---|---|---|
| Supabase 가입/로그인/세션 갱신 | `features/auth`, `components/providers`, `src/proxy.ts` | 이메일 확인 → 프로필 트리거 → `/api/me` |
| 온보딩(기업/바이어 생성) | ops `companies.create`, `buyers.create` | **온보딩 화면은 아직 없음** (API만 존재) — ⬜ 참조 |
| Supabase 리포지토리·RLS | `lib/repositories/supabase.ts`, migration | jsonb/배열 매핑, 정책별 접근 차단 |
| Storage 업로드 | `/api/uploads` | 버킷 생성, 서명 URL |
| LiveKit 1:1 | `features/video/livekit-provider.ts`, `/api/livekit/token` | 2인 접속, 화면공유, data channel |
| OpenAI 실시간 통역 | `features/translation/openai-provider.ts`, `/api/translation/session` | client secret 응답 필드(`value` vs `client_secret`), 이벤트명, 지연, DeltaSegmenter 임계값 |
| OpenAI 회의록 | `lib/openai/summary-provider.ts` | JSON Schema strict 응답, 출처 id 검증 |
| Resend | `lib/providers/resend.ts` | 도메인 인증, ko/en 템플릿 |
| Vercel Cron | `/api/cron/sweep`, `vercel.json` | `CRON_SECRET` |

## 3. 추가 개발 필요 (⬜)
1. **LIVE 온보딩 화면**: 가입 후 기업/바이어 프로필 생성 마법사 (API는 구현됨)
2. 비밀번호 재설정, 회사 멤버 초대(`company_members`)
3. 실시간 반영(Supabase Realtime)으로 폴링 대체
4. 이메일 알림 수신 설정, 다이제스트
5. 바이어 응답 보장/미팅 보장 운영 기능(실제 협력 약정 확보 후)
6. ASR → 용어 인지 MT → 검증 → TTS 대안 파이프라인 및 A/B 지연·정확도 비교
7. 회의 중 실시간 거래조건 패널 자동 하이라이트, 통역 정정 자막 상대방 동기화
8. 산업 확장(식품·패션·생활용품): `industry` 컬럼과 카테고리 설정 분리
9. 결제·해외송금·전자계약·물류·통관 연동 (MVP 범위 외)

## 4. 개선 우선순위
1. (P0) 키 발급 → LIVE 스모크 테스트(§2) → 발견 이슈 수정
2. (P0) LIVE 온보딩 화면
3. (P1) Supabase 쿼리 필터를 DB로 이동(현재 일부 목록은 서버 메모리 필터링, 2,000행 제한)
4. (P1) 통역 지연·정확도 계측 대시보드 (`usage_logs` + 세그먼트 타이밍)
5. (P2) 용어 사전 다국어 확장, 미팅별 사용자 정의 용어 추가 UI
6. (P2) 접근성 감사(스크린리더 실사용 점검), 다크 모드
