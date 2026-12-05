# CLAUDE.md — TradeBridge 개발 규칙

이 파일은 Claude Code와 Codex 및 팀원이 함께 따르는 개발 규칙의 원본입니다. Codex의 진입점인 [AGENTS.md](AGENTS.md)도 이 파일을 참조합니다. 변경 시 PR에서 두 개발자 모두 리뷰합니다.

작업 시작과 기존 세션 재개 시 이 파일을 끝까지 읽고 공통 메모리 `.agent-memory/`(브랜치와 무관한 로컬 worktree — README.md·PROJECT_MEMORY.md·WORK_LOG.md), 아래 §9의 실제 Git 대조 절차를 확인합니다. 에이전트 전환은 사용자가 직접 합니다.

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
- 팔레트 **Matte Porcelain & Charcoal**(사용자 지시 2026-12-06, Blue Gunmetal 대체): 무광 백색 자기(포슬린)와 무광 차콜. 건축 공간의 고밀도 흰 세라믹처럼 부드러운 확산 반사·낮은 정반사, 금속·유광 효과 없음. 회색은 RGB 값이 같은 중립 회색만(노란·베이지·푸른 기 금지). 값은 사용자 명세 그대로 `globals.css` 맨 위 토큰에 있다 — Porcelain 50 #FAFAFA ~ 500 #999999, Charcoal 400 #737373 ~ 950 #121212, 브랜드 #E8E8E8(라이트)·#181818(다크), 면(`--color-surface*`: 배경 #E8E8E8, 카드 #F5F5F5, 떠 있는 면 #FAFAFA, 오목한 면 #E0E0E0·#D6D6D6), 다크 면 #181818·#252525·#333333, 글자·테두리·상호작용 토큰, 그라데이션 5종(`--gradient-porcelain`, `-ceramic`, `-porcelain-light`, `-charcoal`, `-diffused-light`), 재질 값(`--ceramic-highlight`·`-ambient-shadow`·`-depth-shadow`·`-edge-color`). 모든 면을 #E8E8E8 하나로 칠하지 않고 아주 작은 명도 차이로 나눈다. #000·#FFF를 많이 쓰지 않는다. 입력 칸 테두리는 3:1을 위해 `--color-border-field` #737373. 색은 이 토큰에서만 가져오고 다른 색(이전 건메탈·스틸 블루 등)을 섞지 않는다. CSS 변수를 못 쓰는 이메일은 `config/brand.ts`의 같은 값. 기존 OBSIDIAN 변수 이름(`--obsidian-black` 등)은 컴포넌트 호환을 위해 유지하고 새 토큰에 연결만 한다. 어두운 영역은 `.on-dark`. 재질 클래스는 브랜드 영역에만: 우측 브랜드 패널 `.surface-charcoal`(옅은 결, 반사광 없음), 헤더·내비·휴대폰 패널 `.surface-charcoal-soft`, 홈 히어로 `.surface-charcoal-hero`, 표지 `.surface-porcelain-cover`. 금지: 금속·크롬·유광 반사, 푸르거나 누런 회색, 강조색(상태 색은 별도·그대로), 네온·발광, 모든 요소에 같은 그라데이션, 사진 흑백·색 필터, 글자가 안 읽히는 것. 브랜드 재질 위 글자 대비는 `e2e/brand-contrast.spec.ts`가 실제 화면 픽셀로 잰다(WCAG AA). 광고 검증 랜딩 `/buyer-meeting`은 아래 예외 그대로. 브랜드는 화장품 브랜드가 아닌 글로벌 B2B 기술 서비스로 보인다. 화장품 용기 대표 이미지·가짜 제품·고객·지표·거래 보장 표현 금지. 서비스 소개용 화면 그림은 캡처하지 않고 `features/brand/visuals.tsx`에서 앱 토큰으로 직접 그린다(사용자 지시 2026-12-04): 한 그림에 한 가지 내용, 읽을 수 있는 크기(본문 14px 이상, 폭 최대 500px), 보는 사람의 언어로만(바이어에게 한국어 대화를 보여 주지 않음), 가상 데이터, "화면 예시 · 가상 데이터" 표시. 사진은 사용자가 ChatGPT로 만든 사진(`public/images/brand`, 프롬프트 `docs/PHOTO_BRIEF.md`, 넣기 `npm run photos:import`)이다(2026-12-06 49칸 모두 반영). 사진은 만든 비율 그대로(3:2, 홈 브랜드 1:1) 보여 주고 자르거나 색을 바꾸지 않는다. 사진 안에 글자·로고·라벨 금지, 사람은 실제 고객처럼 보이지 않게. 그림 속 병 일러스트 금지. 네온·홀로그램·지구본·움직이는 반사광·WebGL 금지. 상태 색은 분리하고 WCAG 2.2 AA 대비를 지킨다. 색은 `globals.css` 토큰을 쓴다.
  - 예외: 광고 검증 랜딩 `/buyer-meeting`(`src/features/landing`)은 사용자 지시(2026-12-02)로 아이보리·네이비·골드 전용 토큰(`.lp`, `bg-lp-*`)을 쓴다. 앱 화면에는 쓰지 않는다.
- **발표 자료(PPT)처럼 보이지 않게, 실제 업무 앱처럼** (사용자 지시 2026-12-01): 큰 히어로 카드를 세로로 쌓지 말고 대시보드·목록·표 중심으로 구성한다. 화면 제목은 짧게, 그 아래 설명 문장은 넣지 않는다 (`PageHeader`의 부제는 "브랜드 · 제품명" 같은 데이터 한 줄만).
- 본문 15px 이상, 버튼 36~40px 이상, 온보딩·주요 폼의 입력은 52~56px(`components/ui/fields.tsx`). 플레이스홀더를 라벨 대신 쓰지 않고 필수·선택·나중에 입력을 표시한다. `EXPORTER`, `UTC`, ID, "규칙 기반" 같은 내부 용어·코드를 화면에 노출하지 않는다 (역할은 `<RoleName>`).
- 사용법은 작업 화면에 두지 않는다: '이 화면 사용법' 버튼·떠 있는 도움말 버튼·긴 안내 문장 금지. 사용법은 **설정 → 사용법**(`/app/settings`) 한 곳에 실제 화면 캡처 투어(`src/features/help/tours.ts`, GIF처럼 자동 반복) 위주로, 글은 한 줄 제목과 탭했을 때의 단계(`/app/help/[id]`)로만. 새 기능의 단계는 `src/features/help/guides.ts`에 추가한다 (AI 도우미 답변 근거). 화면을 바꾸면 `npm run build && npm run guides:capture`로 투어를 다시 캡처한다.
- **서체(사용자 지시 2026-12-06, 12-05 대체)**: 글꼴 설정은 `globals.css`의 타이포그래피 토큰(`--font-brand-display`, `--font-product-heading`, `--font-product-body`, `--font-interface`, `--font-numeric`, `--tracking-*`, `--weight-*`, `--numeric-variant`, `--data-features`)에서만 가져온다. 제목(h1~h3, `.font-display`): 라틴·베트남어·키릴·그리스 문자는 Manrope(`next/font`), 한글은 **TB Display KR**(SUIT Variable을 한글만 86조각으로 나누고 OFL 예약 이름 때문에 이름을 바꾼 자체 호스팅 파일, `public/fonts/tb-display-kr`, `src/app/tb-display-kr.css`, 다시 만들기 `scripts/split-display-kr.py`). 한국어 화면의 제목은 한글과 단어 사이 띄어쓰기를 한글 글꼴에서 가져온다(Manrope의 띄어쓰기는 한글에 좁다). 일본어 제목·본문은 Pretendard JP(Zen Kaku Gothic New는 7% 넓어 제목 줄이 바뀌어 탈락). 본문·입력·버튼·표는 Pretendard(일본어 화면 Pretendard JP). 표·시간·숫자 입력은 같은 폭 숫자(`tabular-nums lining-nums`), 입력값은 l 꼬리·I 세리프(cv05, cv08). 홈 섹션 제목 굵기는 `font-heading-editorial`(한국어 600, 영어·일본어 700 — 더 가늘면 줄이 바뀜). 아직 없는 언어(중국어 간·번체, 태국어, 아랍어, 힌디어, 벵골어)는 `:lang()` 토큰에 시스템 글꼴만 지정(내려받는 파일 없음, 결합 문자 언어는 자간 normal). 모두 SIL OFL 1.1. 글꼴을 바꾸면 전후 요소 높이·줄 수·페이지 높이를 1920·1440·1280·390에서 비교하고, 실제 그린 글꼴은 Chrome `CSS.getPlatformFontsForNode`로 확인한다. 전역 서체·줄바꿈 규칙은 `@layer base` 안에 둬서 유틸리티(`whitespace-nowrap`, `tracking-*`)가 이기게 한다.
- 국가 입력은 `components/shared/country-picker.tsx`(전 세계 195개국, `config/countries.ts` 데이터: 세 언어 이름·지역·별칭). 주요 시장 → 지역 탭 → 검색(한·영·일 이름, ISO 코드, "UK"·"두바이" 같은 별칭) 순서. 국가 목록을 `ChipSelect`로 다시 나열하지 않는다.
- 새 UI는 `components/ui` + `components/shared`를 재사용. 버튼·입력·카드·배지·테이블·모달을 새로 만들지 않는다.
- 모든 목록/상세는 로딩·빈 상태·오류 상태를 가진다 (`QueryState`, `EmptyState`, `ErrorState`).
- 이모지·과한 그라데이션 금지. 움직임은 절제된 마이크로 인터랙션만(transform/opacity, `EASE_OBSIDIAN`·`MOTION` in `components/motion/tokens.ts`, `transition: all` 금지, reduced-motion 지원). 단계 전환은 온보딩의 "Obsidian Focus"(`components/motion/obsidian-focus.tsx`: 나가기 110ms opacity·scale .985·y −6·blur 2 → 들어오기 280ms scale .97·y 12·blur 4, 방향 인식, 저장 성공 후에만 이동)만 쓰고, 헤더·진행 표시·하단 버튼 바는 다시 마운트하지 않는다. 업무 화면에는 큰 전환을 넣지 않는다. 가상 데이터는 `DemoBadge`로 표시.
- 접근성: 인터랙티브 요소에 label/aria, 키보드 포커스 가능, `focus-visible` 유지.
- 문구: 공통 어휘는 `messages/*.json` + `useTranslations`, 화면 고유 문구는 `useTx()({ ko, en })`로 두 언어 모두 작성.
- **문장 쓰는 법(사용자 지시 2026-12-04)**: 한국 업무 앱처럼 사실을 짧게 쓴다. 광고 문구·명언형 문장("신뢰는 ~에서 시작됩니다", "이제 ~할 차례입니다"), "당신", 번역투, 제목 강제 줄바꿈(`\n`) 금지. 화면 제목은 명사형(예: "브랜드 정보"), 설명은 "~입니다/~합니다" 한 문장. 제목 줄바꿈은 `text-wrap: balance`에 맡긴다. **줄바꿈(사용자 지시 2026-12-04)**: 어느 언어든 한 단어만 다음 줄로 떨어지거나 "할 수 / 있습니다"처럼 붙어야 할 말이 갈라지지 않게 한다 — 문장은 `localize()`의 `typeset`(한국어 의존명사·문장 끝 두 단어 붙임)과 전역 `text-wrap: pretty`가 처리하고, 안내문은 한 줄에 들어가게 짧게 쓴다(같은 말을 제목 아래와 하단 바에 반복하지 않는다). 한국어 괄호는 앞말에 붙인다("확인합니다(영업일 기준 1일 이내)."), 일본어는 단어 사이 띄어쓰기 없이.
- 가입·로그인 오른쪽 패널은 단계마다 바뀌는 정지 전광판(`features/brand/scenes.ts`)이다(사용자 지시 2026-12-04): 제목 7단어 이하(30~34px), 설명은 **한 문장만**(17px, `text-wrap: balance` — 두 문장이면 줄 끝에 다음 문장 첫 단어가 걸린다). 줄이 바뀌어도 되는 구절 경계를 `|`로 표시하고 구절 안에서는 줄을 바꾸지 않는다("Mismatched / numbers" 같은 끊김 방지, 한 구절은 한 줄에 들어갈 길이). 그 아래 사진 겹쳐 쌓기(`visuals.tsx` `PhotoStack`, 사진·문구 원본 `features/brand/photos.ts`, 사용자 지시 2026-12-05): 큰 3:2 사진 한 장(예전 카드 2장 너비의 3분의 2)이 맨 왼쪽에서 시작하고, 3.2초마다 다음 사진이 앞 사진 위에 한 칸 오른쪽으로 겹쳐 올라온다(n장이면 빈 폭을 n-1 등분, 마지막 사진은 오른쪽 끝, 그다음 처음부터). 아래 깔린 사진은 가장자리만 보이고 글은 맨 위 사진에만. 화면마다 사진 3~5장, 모든 화면이 같은 장수가 되지 않게. 비슷한 장면(비행기·배·창가 노트북 등)도 반복하지 않는다. 첫 가입 화면·계정·수출기업 회사 정보 단계는 "세계로·미래"의 느낌과 TradeBridge 홍보를 한 카드 안에 섞고, 제품·희망 시장 단계는 제품·도시 사진, 바이어 단계는 꿈·미래 문구 없이 바이어에게 필요한 것(직접 연결·조건 검색·회사 확인·판매 채널·제품), 공개 홈 히어로는 플랫폼 홍보. 문구는 실제 있는 기능만, 거래·성과 보장 금지. **사진은 사이트 어디에서도 두 번 쓰지 않는다**(`tests/brand-cards.test.ts`가 파일 중복·슬롯·프롬프트 목록을 검사). 재생·멈춤 버튼은 두지 않고(사용자 지시) 점으로 넘긴다. 마우스·포커스가 있으면 멈추고 reduced-motion이면 움직이지 않는다(겹친 상태로 정지). 짧은 화면에서는 `Fit`이 축소, 0.72배 미만이면 숨김. 모바일은 글만. 근거: Lamar·Oregon DOT 옥외광고 문구 수, Baymard 줄 길이.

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

## 9. Claude Code와 Codex의 공통 맥락 관리

### 공유 파일의 역할

- 이 파일은 지속적으로 적용할 공통 개발 지침의 원본이다. AGENTS.md에는 진입 절차와 링크를 유지하며 규칙 원본을 복제하지 않는다.
- **공통 메모리의 단일 기준은 저장소 안 `.agent-memory/` 폴더다.** orphan 브랜치 `agent-memory`를 체크아웃한 git worktree라서 메인 폴더에서 브랜치를 바꿔도 내용이 유지된다. 운영 규칙은 `.agent-memory/README.md`에 있다. `agent-memory` 브랜치는 제품 브랜치·main에 병합하지 않는다.
- `.agent-memory/PROJECT_MEMORY.md`는 현재 사용자 요구사항과 우선순위, 담당 표시, 진행 단계, 다음 작업, 미해결 사항, 보호할 Git 작업을 간결하게 유지한다.
- `.agent-memory/WORK_LOG.md`는 중요한 변경의 목적과 내용, 선택한 방식과 이유, 실패한 접근, 검사 결과와 남은 작업을 이력으로 끝에 추가한다.
- 브랜치에 남아 있는 `docs/PROJECT_MEMORY.md`, `docs/WORK_LOG.md`는 이전 위치를 가리키는 안내 또는 과거 스냅샷이며 갱신하지 않는다.
- 어느 브랜치에서도 읽히는 로컬 진입 파일: Claude Code는 `CLAUDE.local.md`, Codex는 `AGENTS.override.md` (둘 다 `.git/info/exclude`로 무시됨).
- 커밋 메시지 끝에 담당 트레일러 `Agent: Claude Code` 또는 `Agent: Codex`를 붙인다. 이전 커밋은 수정하지 않는다.
- README §7과 ROADMAP은 기존 기능 상태표로 계속 사용한다. 공통 메모리에는 해당 문서를 연결하고 현재 판단에 필요한 차이와 한계를 적는다.
- 비밀 키, 비밀번호, 토큰, 인증 쿠키, 실제 대화 전문과 개인정보를 기록에 넣지 않는다. 환경변수 이름과 관련 파일 위치를 참조한다.

### 작업 시작과 세션 재개

1. 이 파일, PROJECT_MEMORY, 최근 WORK_LOG와 작업 관련 과거 결정을 읽는다. 새 사용자 요구가 기존 기록과 달라지면 최신 요구와 범위를 먼저 기록한다.
2. 모든 터미널 명령 앞에 `export PATH=$HOME/.local/node/bin:$PATH`를 둔다. `git status --short --branch`, `git diff`, `git diff --cached`, `git log -8 --oneline`, `git stash list`로 실제 상태를 확인한다. 관련 미추적 파일과 stash는 내용을 필요한 범위에서 읽되 비밀 파일 내용은 출력하지 않는다.
3. 기록에 언급된 파일·함수·커밋과 현재 코드를 대조한다. 문서의 계획, 실제 구현, 실행한 검사 결과를 구분한다. 기록이 오래됐으면 근거와 함께 정정하고 이어서 진행한다.
4. 상대 에이전트가 바꾼 목적과 선택 이유를 읽고 관련 코드를 확인한다. 의도가 불분명한 변경은 그대로 보존하고, 근거를 더 조사한다. 사용자 판단이 필요한 충돌은 구체적으로 질문하며 독립적으로 가능한 작업을 진행한다.
5. 기능 작업은 `feature/<이름>` 브랜치에서 한다. 적합한 기존 기능 브랜치를 이어 쓸 수 있다. 미커밋 변경이 있으면 경로와 시작 시 차이를 기록하고 자신의 수정 범위를 구분한다.

### 작업 중 갱신

다음 시점마다 현재 작업의 PROJECT_MEMORY와 WORK_LOG를 갱신한다. 긴 작업은 실패한 실험이나 검사 직후에도 남겨 갑자기 중단돼도 이어갈 수 있게 한다.

1. 중요한 구현을 시작하기 전에 목적, 사용자 요구, 범위, 예정 방식을 기록한다. 계획에는 ‘예정’이나 ‘검토 중’을 표시한다.
2. 주요 구현 단계나 기술적 선택이 끝나면 바꾼 경로, 실제 동작, 선택 이유, 대안·실패 원인을 기록한다. 아직 실행하지 않은 실험은 ‘없음’ 또는 ‘미실행’으로 적는다.
3. 검사 후 실행한 명령, DEMO/LIVE 여부, 대상 커밋 또는 작업 트리, 통과·실패와 한계를 기록한다. 과거 세션의 검증을 인용하면 그 사실과 날짜를 명시한다.
4. 사용자 요구 변경, 오류 발견, 작업 방향 변경 시 그 내용과 진행 중인 변경의 위치, 즉시 이어갈 다음 행동을 기록한다.
5. 종료·인계 시 현재 단계와 남은 작업을 정리한다. 커밋했으면 해시를 기록하고 미커밋 상태면 해당 경로를 남긴다. 기억해야 할 과정은 기록 파일에, 현재 상태는 메모리에 남긴다.

각 기록에는 날짜·작성자·브랜치와 확인 기준, 목적·변경·이유·실패·검사·남은 작업을 짧게 쓴다. 같은 작업은 진행 중 항목을 보완해도 된다. 확정된 과거 결정의 정정은 새 항목으로 이유를 남긴다. 새 기록을 쓰기 직전 파일을 다시 읽어 팀원의 최근 추가를 보존한다.

### 팀원과 미커밋 작업 보호

- 자신이 만든 변경과 기존 변경을 식별한다. 의도를 확인하지 않은 다른 사람의 코드를 임의로 되돌리거나 기록 전체를 덮어쓰지 않는다.
- `reset --hard`, `clean`, stash 삭제·자동 복원, 충돌 파일의 한쪽 전체 채택, 미커밋 작업이 있는 상태의 자동 rebase를 인수인계 절차로 수행하지 않는다. 필요한 Git 변경은 사용자 요청과 실제 작업 상태에 맞게 판단한다.
- 커밋할 때 자신의 파일·변경만 명시적으로 stage하고 staged diff를 검토한다. 기존 staged 변경이 섞여 있으면 먼저 구분한다. push는 사용자가 요청했을 때만 한다.
- 브랜치·PR로 협업하는 절차는 `docs/COLLABORATION.md`를 따른다. 에이전트를 번갈아 사용한다는 이유로 별도의 자동 실행이나 전환 시스템을 추가하지 않는다.

### 검증 상태 표기

‘구현됨·미검증’, ‘자동 검사 통과’, ‘LIVE 합성 입력 확인’, ‘실제 사용자·장치 확인’의 범위를 구체적으로 적는다. 테스트 통과를 실제 장치·사람의 청취·번역 정확도 확인으로 확대하지 않는다. 실패·미실행 항목과 필요한 후속 확인을 함께 남긴다.
