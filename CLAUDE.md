# CLAUDE.md — TradeBridge 개발 규칙

이 파일은 Claude Code 및 팀원이 따라야 할 규칙입니다. 변경 시 PR에서 두 개발자 모두 리뷰합니다.

## 0. 항상 지킬 것
- 작업 전 관련 파일을 먼저 읽고, 기존 기능·파일을 불필요하게 삭제하거나 덮어쓰지 않는다.
- 변경 후 `npm run check`(typecheck + lint + test + build)를 통과시킨다. UI 흐름을 바꿨다면 `npm run test:e2e`도 실행한다.
- 구현하지 않았거나 키가 없어 검증하지 못한 기능을 "완료"라고 쓰지 않는다. README §7 / docs/ROADMAP.md 상태표를 함께 갱신한다.
- DEMO에서 동작하는 기능은 LIVE에서도 같은 서비스 코드로 동작해야 한다 (모드별 분기는 provider/repository에만).

## 1. 프로젝트 구조
```
src/app/                 라우트 (페이지는 얇게: features/* 컴포넌트만 렌더)
src/app/api/[...path]    operations 레지스트리 기반 catch-all API (LIVE)
src/app/api/{livekit,translation,integrations,uploads,cron}  외부 연동 전용 라우트
src/components/ui        shadcn 스타일 프리미티브 (button, primitives, overlay)
src/components/layout    앱 셸, 사이드바, 배너, 언어 전환
src/components/shared    공통 패턴 (PageHeader, QueryState, ChipSelect, FileUpload, useFmt …)
src/components/providers AppProviders: 세션(DEMO/LIVE), TanStack Query, useOp/useMutate/useTx
src/features/<domain>    도메인별 UI + 순수 로직 (matching/engine, meetings/state-machine, translation/verify …)
src/lib/api/operations   ★ API 계약: 이름·메서드·경로·Zod 입력·핸들러
src/lib/services         ★ 비즈니스 규칙 + 권한 검사 (DEMO 브라우저 / LIVE 서버 공용)
src/lib/repositories     Repo<T> 인터페이스, memory(localStorage) / supabase 구현
src/lib/providers        Notification/Summary 프로바이더 (demo, resend)
src/lib/{openai,livekit,supabase,server}  LIVE 전용 서버 코드 (import "server-only")
src/lib/demo             시드, 시나리오, localStorage 스토어
src/lib/validation       Zod 스키마 (폼·서비스·API 공용)
src/config               brand, env(서버 전용), matching 기본값, enum 라벨
src/types/domain.ts      ★ 공통 도메인 타입
messages/{ko,en}.json    공통 어휘·내비·랜딩 문구
supabase/migrations      SQL 마이그레이션 (추가만, 수정 금지)
tests/ e2e/ docs/
```

## 2. 디자인 원칙
- **대상 사용자 = 옆에 도와줄 사람 없이 처음 쓰는 중소 수출기업 담당자.** 애플·구글 같은 정석적이고 차분한 UI. 유행하는(MZ) 표현·개발자스러운 화면 금지.
- 밝은 회색(#f5f5f7) 배경 + 흰 카드, 파란색 하나(`--primary` #0066cc)만 강조. 색은 반드시 `globals.css` 토큰(`bg-primary`, `text-muted-foreground`, `bg-danger-soft` …)으로.
- 본문 15px 이상, 버튼·입력 높이 40px 이상. 화면 제목/설명은 "이 화면에서 무엇을 하는지"를 쉬운 말로. `EXPORTER`, `UTC`, ID, "규칙 기반" 같은 내부 용어·코드를 화면에 노출하지 않는다 (역할은 `<RoleName>`).
- 혼자 쓸 수 있게: 새 화면은 `src/features/help/guides.ts`에 사용법(단계·버튼 이름)을 추가한다 — 같은 내용이 '이 화면 사용법' 버튼, 사용법 센터(`/app/help`), 홈의 '시작하기', AI 도우미 답변 근거로 쓰인다.
- 새 UI는 `components/ui` + `components/shared`를 재사용. 버튼·입력·카드·배지·테이블·모달을 새로 만들지 않는다.
- 모든 목록/상세는 로딩·빈 상태·오류 상태를 가진다 (`QueryState`, `EmptyState`, `ErrorState`).
- 이모지·과한 그라데이션·애니메이션 금지. 가상 데이터는 `DemoBadge`로 표시.
- 접근성: 인터랙티브 요소에 label/aria, 키보드 포커스 가능, `focus-visible` 유지.
- 문구: 공통 어휘는 `messages/*.json` + `useTranslations`, 화면 고유 문구는 `useTx()({ ko, en })`로 두 언어 모두 작성.

## 3. 공통 데이터 타입
`src/types/domain.ts`가 단일 진실 공급원입니다. 필드 추가 시 순서:
1. `domain.ts` 수정 → 2. Zod 스키마 → 3. 시드 → 4. **새 SQL 마이그레이션 파일** → 5. 서비스/화면.
시간은 모두 UTC ISO 문자열로 저장하고 `useFmt()`로 사용자 타임존에 맞춰 표시합니다.

## 4. API 및 DB 규칙
- 새 API = `src/lib/api/operations.ts`에 `op(method, path, zodSchema, handler)` 추가. 핸들러는 `src/lib/services/*` 함수만 호출.
- 권한 검사는 **서비스 함수 안에서** (`requireRole`, `ownsCompany`, `assertPartyOrAdmin`, `partyOf`). UI 가드는 UX용일 뿐이다.
- 오류는 `AppError(code, message)`로 던지고, 응답 형식은 `{ error: { code, message, details? } }`로 통일.
- 상태 전이는 `features/meetings/state-machine.ts`의 표를 통해서만. 거래 단계 자동 진행은 `advanceDeal`(역행 금지).
- AI가 추출한 거래조건은 항상 `CANDIDATE`로 저장. 주문 확정은 양측 사용자 확인으로만 (`orderConfirmedBy`).
- DB: 마이그레이션은 `supabase/migrations/YYYYMMDDHHMMSS_<name>.sql` **새 파일 추가만** 허용. 기존 파일 수정 금지. 컬럼은 snake_case (repository가 camelCase로 변환). 모든 새 테이블에 RLS 활성화 + 정책 작성.

## 5. 보안 요구사항
- 서버 비밀(`SUPABASE_SECRET_KEY`, `OPENAI_API_KEY`, `LIVEKIT_API_SECRET`, `RESEND_API_KEY`)은 `src/config/env.ts`(server-only)에서만 읽는다. 클라이언트에는 `PublicConfig`만 전달.
- OpenAI/LiveKit 자격 증명 발급 API는 인증 + 해당 미팅 참가자 + 미팅 상태 + 양측 동의 + 일일 사용량 상한을 모두 확인한다.
- 관리자 권한은 DB(`profiles.role`)에서만 부여. 가입·프로필 수정으로 role/company_id/buyer_id 변경 불가 (트리거로 차단).
- DEMO 역할 전환(`loginDemo`, `demo.*` op)은 LIVE에서 존재하지 않거나 거부된다. 이 분리를 깨는 변경 금지.
- 로그에 요청 본문·개인정보·키를 남기지 않는다 (`lib/server/http.ts` 참고). 업로드는 MIME·크기 제한 (`UPLOAD_LIMITS`).
- 사용자 입력은 Zod로 검증하고, HTML로 렌더링하지 않는다 (이메일 템플릿은 escape).

## 6. 테스트 요구사항
- 순수 로직(매칭, 상태 전이, 번역 검증, 추출, 요약) 변경 시 `tests/*.test.ts`에 케이스 추가.
- 서비스 흐름 변경 시 `tests/services.test.ts`(메모리 리포지토리로 DEMO와 동일 코드 실행) 갱신.
- 화면 흐름 변경 시 `e2e/flow.spec.ts`의 `data-testid`를 유지하거나 함께 수정.

## 7. 기존 기능 보존 규칙
- 공개 API 경로·op 이름·`data-testid`·도메인 타입 필드의 이름 변경/삭제는 PR 설명에 명시하고 두 개발자 승인 후 진행.
- 시드 ID(`did()`)는 E2E와 seed.sql에서 사용되므로 변경하지 않는다.

## 8. 팀 공동 개발 시 변경 규칙
- 영역 소유: A = platform/companies/buyers/products/matching/deals/admin, B = video/translation/glossary/summaries. 상대 영역 수정은 PR에서 상대 리뷰 필수.
- 공유 파일(`types/domain.ts`, `lib/api/operations.ts`, `lib/validation/schemas.ts`, `supabase/migrations/*`, `messages/*`)은 작은 PR로 먼저 머지한 뒤 기능 PR을 올린다.
- 커밋 메시지: `feat(meetings): …`, `fix(translation): …`, `docs: …` (Conventional Commits).
