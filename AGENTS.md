# AGENTS.md — Codex 작업 지침 (TradeBridge)

이 저장소에서 작업하는 AI 코딩 에이전트(Codex 등)를 위한 인수인계 문서입니다.
**개발 규칙의 원본은 [CLAUDE.md](CLAUDE.md)입니다. 작업 전에 반드시 읽고 그대로 따르세요.** 이 파일과 충돌하면 CLAUDE.md가 우선합니다.

## 1. 한 줄 요약
국내 중소 화장품 수출기업 ↔ 해외 바이어 매칭 + AI 실시간 통역(한↔영) 화상회의 + 견적·샘플·주문까지의 거래 관리 B2B SaaS MVP.
Next.js 16 / React 19 / TS / Tailwind 4 / Supabase / LiveKit / OpenAI(gpt-realtime-translate, Responses) / Resend.

## 2. 환경
- Node **24.22.3** (`.nvmrc`). 이 Mac에는 nvm 없이 `~/.local/node`에 설치되어 있으므로 명령 앞에:
  ```bash
  export PATH=$HOME/.local/node/bin:$PATH
  ```
- `.env.local`에 실제 키가 모두 들어 있음 (`APP_MODE=live`). git에는 없음 — 절대 커밋하지 말 것.
  DEMO로 보고 싶으면 `APP_MODE=demo npm run dev`.
- 원격: `git@github.com:jeongchihoon/tradebridge.git` (private, SSH 키 등록됨). 기본 브랜치 `main`.

| 명령 | 용도 |
|---|---|
| `npm run dev` | 개발 서버 :3000 |
| `npm run check` | typecheck + lint + test + build — **모든 변경 후 통과 필수** |
| `APP_MODE=demo npx playwright test` | E2E (DEMO 모드로 실행해야 함. UI 흐름 변경 시 필수) |
| `npm run db:seed:live` | 가상 카탈로그를 LIVE Supabase에 upsert |

## 3. 현재 상태 (2026-11-30)
- DEMO 전체 흐름: ✅ (Vitest 41개, Playwright 4개 통과)
- LIVE 키 5종 실제 호출 확인: ✅ OpenAI 통역 client secret(`value` 필드), 회의록 모델 `gpt-6-luna` JSON Schema, LiveKit 서버 API·토큰 발급, Resend 발송, Supabase
- Supabase: `_init.sql` + `_grants.sql` 적용, 시드 로드 완료. 로그인 → 대시보드 → 매칭 → 미팅 요청 저장 → 알림 ✅
- UI: 애플·구글풍 차분한 스타일, 홈 '시작하기', 화면별 '이 화면 사용법', `/app/help`, AI 도우미(`assistant.ask`) ✅
- 상세 상태표: [README.md §7](README.md), [docs/ROADMAP.md](docs/ROADMAP.md)

### LIVE 테스트 계정 (`.env.local`의 `TEST_ACCOUNT_PASSWORD`, 셋 다 동일)
- `exporter@tradebridge.test` — 한울랩(HANUL LAB) 소속
- `buyer@tradebridge.test` — Maple Glow Distribution 소속
- `admin@tradebridge.test` — 관리자
- 테스트용 확정 미팅: `/app/meetings/aed3d12d-01dd-42b1-a7c6-1414feb5fe5a/room` (수출기업↔Maple Glow, SCHEDULED)

## 4. 다음 작업 (우선순위 순)
각 작업은 `feature/<name>` 브랜치 → `npm run check` → (UI 변경 시) E2E → Conventional Commit.

1. **실시간 통역 LIVE 검증·수정** (`features/translation/openai-provider.ts`, `features/video/livekit-provider.ts`, `/api/translation/session`)
   - Chrome 일반 창(수출기업) + 시크릿 창(바이어)으로 위 미팅 방 입장 → 양측 동의 → AI 통역 ON. 이어폰 필수.
   - 확인: 상대 영상·음성, 상태 `CONNECTED → TRANSLATING`, 번역 음성 재생, 자막 저장, 숫자 오역 경고.
   - 미검증 지점: Realtime translation WebRTC 이벤트 이름, transcript delta 필드명, `DeltaSegmenter` 1.2초 임계값. 실제 이벤트를 로그로 찍어 맞출 것.
   - 이후 회의 종료 → OpenAI 회의록 생성·승인까지 확인.
2. **LIVE 온보딩 화면** — 가입 직후 회사/바이어 프로필이 없어 아무것도 못 함. API(`companies.create`, `buyers.create`)는 있음. 단계형 마법사(한 화면에 질문 몇 개씩, 큰 버튼, 진행 표시)로. 완료 후 홈 '시작하기'로 이동.
3. **안내 영상** — DEMO 흐름(제품 등록 / 미팅 요청 / 화상회의·통역 / 회의록 승인)을 Playwright `video: 'on'`으로 녹화 → `public/guides/*.webm` → `features/help/guides.ts`에 `video` 필드 추가 → 사용법 화면에 표시. 30~90초, 자막 문구 포함.
4. **로그인·랜딩 페이지 정리** — 앱 내부와 같은 디자인 톤. 로그인 화면이 비어 보임(설명·도움 링크 추가).
5. **Resend 도메인 인증** — 현재 `onboarding@resend.dev`라 계정 소유자 외 수신자는 `FAILED`. 도메인 인증 후 `EMAIL_FROM` 변경.
6. ROADMAP §4의 P1 항목 (Supabase 쿼리 필터를 DB로 이동 등).

## 5. 꼭 지킬 것 (요약 — 전체는 CLAUDE.md)
- **대상 사용자는 옆에 도와줄 사람 없이 처음 쓰는 중소기업 담당자.** 정석적이고 차분한 UI, 쉬운 말. `EXPORTER`, `UTC`, ID, 영어 에러 원문 같은 내부 표현을 화면에 노출 금지 (역할은 `<RoleName>`).
- 새 화면을 만들면 `src/features/help/guides.ts`에 사용법을 추가 (버튼 이름 그대로, 단계별). 이것이 화면 도움말·사용법 센터·AI 도우미의 근거.
- 색·크기는 `globals.css` 토큰과 `components/ui`, `components/shared`만 사용. 새 버튼/카드/모달 만들지 말 것.
- API는 `src/lib/api/operations.ts`에 `op(...)` 추가 → 핸들러는 `src/lib/services/*`만 호출 → 권한 검사는 서비스 안에서.
- DEMO/LIVE 분기는 provider/repository에만. 같은 서비스 코드가 양쪽에서 돌아야 함.
- DB 변경은 `supabase/migrations/`에 **새 파일만** 추가 (기존 파일 수정 금지). 새 테이블은 RLS + 정책 + `updated_at` 트리거, 그리고 grants(service_role/authenticated) 포함. 적용은 Supabase SQL Editor에서.
- 시드 ID(`did()`), `data-testid`, op 이름, 공개 API 경로 변경 금지(필요 시 명시).
- 검증 못 한 기능을 "완료"라고 쓰지 말 것. README §7 / ROADMAP 상태표를 함께 갱신.

## 6. 알아두면 좋은 함정
- 최신 Supabase는 새 테이블에 권한을 자동 부여하지 않음 → `42501 permission denied`. grants 마이그레이션 참고.
- `npm run build`는 `.env.local`을 읽어 LIVE로 빌드됨. E2E는 `APP_MODE=demo`로 실행.
- Next 16: 미들웨어는 `src/proxy.ts`. React Compiler 린트 규칙이 엄격함(effect 안 setState, ref 읽기 등).
- AI가 추출한 거래조건은 항상 `CANDIDATE`, 주문 확정은 양측 확인으로만.
