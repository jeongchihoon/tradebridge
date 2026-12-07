# TradeBridge

국내 중소 화장품 브랜드와 해외 바이어를 연결하고, 화장품·무역 특화 AI 양방향 통역 화상회의로 수출 상담부터 견적·샘플·주문 확정까지 관리하는 B2B SaaS MVP입니다.

> 서비스명·로고·브랜드 색상은 `src/config/brand.ts`(+ `src/app/globals.css`의 `--primary` 등)에서 한 번에 변경합니다.

**흐름:** 회원가입 → 기업·제품 등록 → 바이어 탐색·추천 → 미팅·사전 채팅 신청(시범 기간에는 결제 없이 바로 전달) → 번역 채팅·일정 조율 → AI 통역 화상회의 → AI 회의록 → 견적·샘플 요청 → 거래조건 협의 → 주문 확정

---

## 1. 기술 스택

| 영역 | 사용 기술 |
|---|---|
| Framework | Next.js 16 (App Router, Route Handlers, Turbopack) · React 19 · TypeScript 5.9 |
| UI | Tailwind CSS 4 · shadcn/ui 스타일 컴포넌트(Radix UI) · Lucide · Recharts · Sonner |
| 데이터 | TanStack Query 5 · React Hook Form 7 · Zod 4 |
| i18n | next-intl 4 (쿠키 기반 ko/en) |
| LIVE 연동 | Supabase (Auth·Postgres·Storage) · LiveKit · OpenAI Realtime Translation / Responses · Resend |
| 테스트 | Vitest 5 · Playwright 1.65 |
| 런타임 | **Node.js 24.22.3 LTS** (`.nvmrc`) · npm 11 |

## 2. 설치 및 로컬 실행

```bash
nvm use            # .nvmrc → Node 24.22.3 (없으면: nvm install)
```

```bash
npm ci
```

```bash
npm run dev
```

브라우저에서 http://localhost:3000 을 엽니다. `.env.local`이 없어도 **DEMO 모드로 바로 실행**됩니다.

| 명령 | 설명 |
|---|---|
| `npm run dev` | 개발 서버 (DEMO 기본) |
| `npm run build` / `npm start` | 프로덕션 빌드 / 실행 |
| `npm run lint` | ESLint (Next + React Compiler 규칙) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Vitest 단위·서비스 테스트 |
| `npm run test:e2e` | Playwright (빌드 후 `npm start`로 서버 기동, 최초 1회 `npx playwright install chromium`) |
| `npm run check` | typecheck + lint + test + build |
| `npm run db:seed:generate` | 데모 시드 → `supabase/seed.sql` 재생성 |

## 3. DEMO 모드 사용법 (기본값)

- 외부 API 키 없이 동작합니다. **외부 API 호출, 실제 이메일 발송, 실제 금전 지급은 일어나지 않습니다.**
- 모든 데이터는 이 브라우저의 `localStorage`에 저장되어 새로고침 후에도 유지됩니다. 로그인 역할은 탭별(`sessionStorage`)이라 **여러 탭에서 서로 다른 역할로** 동시에 흐름을 확인할 수 있습니다.
- 우측 상단 프로필 메뉴 → **데모 데이터 초기화**로 초기 시드를 복원합니다.
- 화면 상단의 노란 배너와 `DEMO` 배지가 가상 데이터·시뮬레이션임을 항상 표시합니다.

### 가상 계정 (`/login`에서 비밀번호 없이 선택)

| 역할 | 기본 계정 | 비고 |
|---|---|---|
| 수출기업 | 김지현 · HANUL LAB (외 9개 브랜드) | 기본 언어 한국어 |
| 해외 바이어 | Olivia Tremblay · Maple Glow Distribution, Canada (외 21개) | 기본 언어 영어 |
| 관리자 | TradeBridge Ops (Demo) | 승인·매칭·보상·용어·설정 |

> 모든 기업·바이어·인물·제품은 **가상**이며 실제 업체와 무관합니다. 실제 제휴 실적·거래액은 표시하지 않습니다.

### 추천 시연 순서
1. 수출기업으로 입장 → 기업 프로필 수정 → 제품 등록 → **바이어 탐색**에서 점수·추천 이유 확인 → 미팅 요청
2. 다른 탭에서 바이어로 입장 → 미팅 상세에서 시간 수락 → 일정 확정 → 처리 동의
3. 수출기업 탭 → 미팅 → **화상회의 입장** → 동의 → **AI 통역 ON**
   - `…/room?demoSpeed=4` 로 시나리오를 빠르게 재생할 수 있습니다.
   - 시나리오에는 의도적 오역 3건(병풀→"disease grass", MOQ 1,500→15,000, 4주→4 days)이 있으며 검증 모듈이 오류 후보로 표시합니다.
4. 종료 → AI 회의록 생성·승인(양측) → 바이어: 견적·샘플 요청 → 수출기업: 견적 전달·샘플 발송 → 거래 Kanban
5. 관리자 → 보상 관리(참석 확인 → 지급 승인 → 지급 완료 기록) → 감사 로그

## 4. LIVE 모드 전환

1. 아래 서비스 설정 후 `.env.local` 작성 (`.env.example` 복사). **실제 키는 절대 커밋하지 않습니다** (`.gitignore` 처리됨).
2. `APP_MODE=live`
3. 재시작. 필수 값이 빠지면 화면 상단에 **설정 오류 배너**가 뜨고 API는 `503 NOT_CONFIGURED`를 반환합니다 — 가짜 데이터로 대체하지 않습니다.
4. 관리자 → **API 연동 상태**에서 각 서비스 설정 여부(키 값은 표시하지 않음)를 확인합니다.

### 환경변수

| 변수 | 용도 | 발급 위치 |
|---|---|---|
| `APP_MODE` | `demo`(기본) / `live` | - |
| `NEXT_PUBLIC_APP_URL` | 이메일 링크 등 절대 URL | 배포 도메인 |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 프로젝트 URL | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 브라우저 인증용 공개 키 | 同 (Publishable key) |
| `SUPABASE_SECRET_KEY` | **서버 전용** 서비스 키 | 同 (Secret key) — 브라우저 노출 금지 |
| `SUPABASE_STORAGE_BUCKET` | 문서 버킷명 (이미지는 `<이름>-public`) | 마이그레이션이 생성 |
| `LIVEKIT_URL` / `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` | 화상회의 | LiveKit Cloud → Project Settings → Keys |
| `OPENAI_API_KEY` | 실시간 통역·회의록 (**서버 전용**) | platform.openai.com → API keys |
| `OPENAI_TRANSLATION_MODEL` | 기본 `gpt-realtime-translate` | - |
| `OPENAI_TRANSCRIPTION_MODEL` | 원문 자막 모델, 기본 `gpt-realtime-whisper` | - |
| `OPENAI_SUMMARY_MODEL` | Responses API 회의록 모델 (JSON Schema 지원 모델) | - |
| `TRANSLATION_SESSIONS_PER_USER_PER_DAY` / `SUMMARIES_PER_USER_PER_DAY` | 비용 상한 (기본 20 / 30) | - |
| `OPENAI_AGENT_MODEL` | 미팅 후 AI 비서(도구 호출) 모델. 비우면 회의록 모델 | - |
| `OPENAI_ASSISTANT_MODEL` / `ASSISTANT_QUESTIONS_PER_USER_PER_DAY` | AI 도우미 모델(기본: 회의록 모델) / 일일 질문 상한(기본 60) | - |
| `RESEND_API_KEY` / `EMAIL_FROM` | 이메일 알림 | resend.com → API Keys / 인증된 도메인 주소 |
| `CRON_SECRET` | `/api/cron/sweep` 보호 (Vercel Cron) | 임의의 긴 난수 |

### Supabase 설정
1. 프로젝트 생성 → 위 키 복사
2. 마이그레이션 실행 (둘 중 하나)
   - Supabase CLI: `supabase link --project-ref <ref>` 후 `supabase db push`
   - 또는 SQL Editor에서 `supabase/migrations/` 파일을 **이름 순서대로** 실행 (`…_init.sql` → `…_grants.sql`)
   - `_grants.sql`은 필수: 최신 Supabase 프로젝트는 새 테이블에 권한을 자동 부여하지 않아 없으면 서버 키로도 `42501 permission denied`
3. (선택) 가상 카탈로그 로드: `npm run db:seed:live` (`.env.local`의 secret key로 upsert) 또는 SQL Editor에서 `supabase/seed.sql` 실행
4. Auth → URL Configuration: Site URL과 Redirect URL에 배포 주소 `/login` 추가. 이메일 확인 사용 권장
5. 첫 관리자 지정 (앱에서 불가, SQL로만):
   ```sql
   update profiles set role = 'ADMIN' where email = 'ops@your-company.com';
   ```

### LiveKit 설정
LiveKit Cloud 프로젝트 생성 → `wss://…livekit.cloud` URL과 API Key/Secret을 입력합니다. 토큰은 `/api/livekit/token`이 해당 미팅의 승인된 참가자에게만 2시간짜리로 발급합니다.

### OpenAI 설정
- 실시간 통역: `gpt-realtime-translate` 전용 번역 세션(WebRTC). 서버가 `/v1/realtime/translations/client_secrets`로 단기 토큰을 발급하고, 브라우저는 상대방의 **원본 음성 트랙만** 입력으로 보냅니다.
- 공식 문서상 이 모델은 **사용자 정의 프롬프트·용어집을 지원하지 않으므로**, 전문 용어·거래조건 검증은 별도 파이프라인(`src/features/translation/verify.ts`)이 담당합니다.
- 회의록: Responses API + JSON Schema(strict). 자막에 없는 수치·합의는 만들지 않도록 제한하고 출처 segment id를 검증합니다.

### Resend 설정
도메인 추가 → DNS(SPF/DKIM) 인증 → `EMAIL_FROM`에 인증 도메인 주소 사용. 미설정 시 인앱 알림만 저장되고 이메일 상태는 `NOT_SENT`로 기록됩니다.

## 5. GitHub 연결

원격 저장소는 아직 만들지 않았습니다. GitHub에서 **비공개** 저장소를 만든 뒤:

```bash
git remote add origin git@github.com:<org>/<repo>.git
```

```bash
git push -u origin main
```

브랜치 전략·PR 규칙은 [docs/COLLABORATION.md](docs/COLLABORATION.md)를 참고하세요.

## 6. Vercel 배포

1. Vercel → New Project → GitHub 저장소 import (Framework: Next.js 자동 인식)
2. Environment Variables에 §4 변수 입력 (Production / Preview 분리 권장, Preview는 별도 Supabase 프로젝트)
3. Node.js 버전 24.x 선택
4. `vercel.json`의 Cron(`/api/cron/sweep`, 매시)은 `CRON_SECRET`을 설정해야 동작합니다 — 응답 기한 만료·리마인더 처리
5. 배포 후 Supabase Auth Redirect URL에 배포 도메인 추가

## 7. 현재 구현 및 검증 상태 (2026-12-04)

| 구분 | 상태 |
|---|---|
| 바이어 가입 3단계(2026-12-04): 회사 → 판매처(채널·국가) → 찾는 제품(종류 필수, 가격·수량은 나중에) 후 바로 홈. 가입 중 브랜드 탐색·미팅 요청 단계 제거(브랜드 탐색 메뉴는 유지). 거래처·실적·인증·매입 시기는 유통 정보·소싱 조건 화면에서 입력. 홈 '내 프로필'에 회사·담당자 확인 항목 | ✅ DEMO: `npm run check`, `APP_MODE=demo npx playwright test` 25개(새 바이어 3단계→홈 포함), 375px 브라우저 확인. 수출기업 가입은 변경 없음. ⚠️ LIVE 신규 바이어 가입 미검증 |
| 회사·담당자 확인(2026-12-04, 로컬 미커밋): 사업체 확인(국세청 사업자등록 상태·진위 / EU VAT VIES / LEI GLEIF, 없으면 운영팀)과 담당자 확인(회사 도메인 메일 6자리 코드 또는 재직 서류)을 따로 관리. 기업 온보딩 1단계 사업자번호·대표자·개업일 필수(체크 숫자 검사, 조회는 뒤에서), 바이어는 등록번호 선택(2026-12-05: 나라별 이름·형식·체크 숫자로 받음 — 일본 法人番号, 미국 EIN, 프랑스 SIREN 등 21개국 + EU VAT, 프랑스·영국은 자동 조회, 바이어도 미팅 수락 전 회사 확인). 두 항목이 '확인 중' 이상이어야 미팅 신청, LIVE 결제 확인은 둘 다 확인 완료 필요. 근거·규칙: `docs/VERIFICATION.md` | ✅ DEMO: `npm run check`(Vitest `tests/verification.test.ts` 12개 포함), `APP_MODE=demo npx playwright test` 24개, DEMO 브라우저 390px(코드 받기→확인 완료). ⚠️ LIVE 미검증: 국세청·VIES·GLEIF 실제 호출, Resend 코드 메일. `NTS_SERVICE_KEY` 미발급. 마이그레이션 `20261205090000` 운영 DB 적용 완료(2026-12-06, 열·테이블·RLS 조회로 확인) |
| 원클릭 DEMO 체험(2026-12-04, 로컬 브랜치): `/login` 첫 화면에 ‘진행 중인 거래 체험’(기업으로/바이어로 체험)과 ‘처음부터 체험’(새 기업/새 바이어로 시작, 누를 때마다 빈 체험 계정으로 다시 시작) 버튼, 바로 들어가는 주소 `/login?demo=seller·buyer·new-seller·new-buyer·admin`(DEMO에서만 동작), 앱 상단 ‘DEMO · 체험’ 메뉴(역할 바꾸기·상대 역할 새 탭·처음부터·초기화), DEMO 안내 줄의 ‘체험 시작 화면’ 링크, 미팅 목록이 내용 있는 첫 탭을 먼저 표시 | ✅ DEMO 자동 검사: `npm run check`(Vitest 177개·빌드), `APP_MODE=demo npx playwright test` 24개 통과(새 기업 회사→제품 2개→진출국→바이어→미팅·사전 채팅 신청→메시지, 양측 회의록 승인·새 탭 상대 역할·메뉴 전환, 390/320px 가로 넘침 없음 포함). DEMO 브라우저에서 새 바이어 시작·회의실 동의→입장→시나리오 자막 확인. 기존 시드 ID·`data-testid` 유지. ⚠️ DEMO 자막은 시나리오 재생이며 실제 AI 통역 검증이 아님. 출시 전 로그인·기업 확인·결제 작업은 `docs/LAUNCH_READINESS.md` |
| 미팅 결제 묶음·사전 채팅·샘플/소량 시험 주문 구분(2026-12-04, 로컬 브랜치) | ✅ DEMO 자동 검사: `npm run check`(Vitest 173개·빌드 포함), `APP_MODE=demo npx playwright test`(22개), 사용법 캡처 4개와 제품 화면 재캡처 1개 통과. 신규 미팅 신청에 사전 메시지 채팅을 포함. DEMO는 모의 결제, LIVE는 외부 결제 확인 대기로 보관 후 관리자 확인 시 상대에게 전달. 샘플은 샘플 가능 여부, 소량 시험 주문은 제품별 가능/협의/불가·시험 최소 수량과 바이어의 희망/절대 상한으로 비교하며 협의·미정은 유지. SQL은 운영 DB 적용 완료(2026-12-06, 원본 파일은 운영 DB에 이미 있는 제약 이름과 겹쳐 실패 → 같은 내용에 제약 이름만 바꾼 `20261206120000_meeting_bundle_trial_orders_apply.sql`로 적용). 온라인 결제 수단·요금·실제 송금 확인은 연동하지 않음. 데모 번역은 원문 표시; LIVE 메시지 번역·실제 사용자 사용은 미검증 |
| 결제 단계 끔(2026-12-07, 사용자 결정 "시범 기간이니 결제 얘기를 빼자") | ✅ 자동 검사(Vitest 227·DEMO E2E 39). 운영·DEMO 모두 미팅 신청이 바로 상대에게 전달되고 화면의 결제 문구를 뺐다. 결제 확인 기능 코드는 남겨 두었고 `src/lib/server/context.ts`의 `meetingBundleOnRequest`를 "PENDING"으로 바꾸면 다시 켜진다. 운영에서 실제 두 계정의 신청 → 수락 → 화상회의는 미확인. |
| 연락처 비공개(2026-12-07, 사용자 결정 "이메일은 등록하되 서로에게 보이지 않게, 연락은 플랫폼에서만") | ✅ 자동 검사(Vitest 230·DEMO E2E 39). 모든 API 응답(DEMO·LIVE 공용 `services/contact-privacy.ts`)에서 상대 회사·바이어의 이메일·전화를 지우고 담당자 이름만 남긴다(본인·관리자는 그대로). 운영 DB에 `20261207120000_hide_partner_contacts.sql` 적용(로그인 사용자·익명은 `contact` 열 조회 불가, 확인 쿼리 결과 false). 알림 메일은 서버가 등록 이메일로 보낸다. 채팅에 직접 적은 연락처를 가리는 기능은 없다. |
| 자동 공개(2026-12-07, 사용자 결정 "결제 빼고는 무료 플랫폼처럼 자동으로") | ✅ 자동 검사(Vitest 231·DEMO E2E 39). 새 기업·바이어는 가입 즉시 `APPROVED`(관리자 승인 대기 없음, 관리자는 나중에 중지·거절 가능). '운영팀이 확인한 브랜드만' 문구를 '프로필마다 회사 확인 상태 표시'로 바꿈. 미팅 신청은 회사 확인(사업자·담당자, 자동 조회 또는 자료 제출)만 필요. ⚠️ Supabase Auth 기본 메일(사용자 지정 SMTP 꺼짐)이라 외부 사용자에게 가입 확인 메일이 가지 않을 수 있음, Resend 발신 주소 미확인, 국세청 키(`NTS_SERVICE_KEY`) 없음. |
| 온보딩 다중 제품 등록(2026-12-04, `feature/graphite-experience`) | ✅ DEMO: 첫 제품과 두 번째 제품을 각각 저장하고, 중간에 나갔다 돌아와 이어 등록한 뒤 다음 단계로 진행. 저장된 제품 목록 표시, 빈 새 제품 입력 화면에서는 추가 저장 없이 진행 가능. 320·390·1440px 가로 넘침 없음. `npm run check` Vitest 168개, Playwright E2E 21개 통과. 2026-12-04 Vercel 운영 배포 READY(`13865f6`, `dpl_3GbStWsFWHoJvAtXEb93GpKYyfoP`), 공개 페이지 200·비로그인 온보딩 API 401 확인. ⚠️ 로그인 후 LIVE 새 계정에서 여러 제품 저장은 미검증; DB/API 변경 없음 |
| Blue Gunmetal 색·사진 겹쳐 쌓기(2026-12-05, `feature/graphite-experience`) | ✅ 로컬 DEMO 자동 검사: 사용자 명세 색 토큰(`globals.css`) 적용·이전 그래파이트/보라 색 제거, 금속 위 글자 대비를 실제 화면 픽셀로 측정(`e2e/brand-contrast.spec.ts`(당시 이름 gunmetal-contrast): 로그인·가입·홈·온보딩 양 역할, 1280~1920·390·768px), 가입·로그인·홈 사진이 한 칸씩 오른쪽으로 겹쳐 쌓이는 방식(화면마다 3~5장, 3:2 원본 비율, 흑백 처리 제거), reduced-motion 정지 상태. `npm run check` Vitest 207, DEMO E2E 31 통과. ⚠️ 사진 49칸은 사용자가 ChatGPT로 만들 예정(`docs/PHOTO_BRIEF.md`)이며 지금은 기존 Unsplash 사진을 임시로 쓴다(임시 사진은 비율이 달라 일부 잘림). 광고 랜딩 `/buyer-meeting`은 실험 중이라 색 유지. 영상 통화 화면의 말하기 표시색(B 영역)은 그대로 |
| Matte Porcelain & Charcoal 색(2026-12-06, `feature/graphite-experience`) | ✅ 로컬 DEMO 자동 검사: Blue Gunmetal·메탈릭 색 제거, 사용자 명세 포슬린·차콜 토큰(`globals.css`)과 이메일 색(`config/brand.ts`) 적용, 상태 색 유지. 바꾸기 전후 14개 화면(1440·390px)을 실제 브라우저로 비교해 모든 요소의 위치·크기·글자 크기·모서리·여백이 같음(차이는 현재 시각에 따라 바뀌는 날짜 글자 폭 1px뿐). 브랜드 재질 위 글자 대비 픽셀 측정(`e2e/brand-contrast.spec.ts`). 광고 랜딩 `/buyer-meeting` 색과 영상 통화 말하기 표시색(B 영역)은 그대로 |
| 글로벌 타이포그래피(2026-12-06, `feature/graphite-experience`) | ✅ 로컬 DEMO 자동 검사: 제목 Manrope(라틴·베트남어·키릴) + TB Display KR(SUIT 한글, 86조각 자체 호스팅, OFL 이름 변경), 본문·입력 Pretendard 유지, 표·숫자 같은 폭 숫자, 입력값 l/I 구별, 글꼴 토큰(`globals.css`)과 미지원 언어 `:lang()` 시스템 글꼴 토큰. 전후 20화면×4해상도(1920·1440·1280·390) 비교: 페이지 높이 변화 0, 줄 수 변화 1곳(바이어 온보딩 영어 1280px 오른쪽 패널 제목 — 이전에는 한 구절이 상자보다 2px 넓어 구절 안에서 끊겼고 이제 구절 규칙대로 한 줄). Chrome이 실제로 그린 글꼴 확인(제목 TB Display KR·Manrope, 본문 Pretendard). ⚠️ 일본어 제목은 Pretendard JP 유지(Zen Kaku 7% 넓어 탈락), 중국어·태국어·아랍어 등은 화면 언어가 없어 시스템 글꼴 토큰만, 실제 기기·사람 눈 검수 미실행 |
| 바이어 미팅 요청 받기 스위치(2026-12-06, `feature/graphite-experience`) | ✅ 로컬 DEMO 자동 검사: 미팅 화면 오른쪽 위 스위치(바로 저장, 끄면 브랜드가 새 요청 못 보냄, 잡힌 미팅은 진행) + 바이어 가입 마지막 단계 '찾는 제품' 맨 아래에서 한 번 선택(기본 켜짐, 같은 값). 서비스 테스트·E2E(가입 중 끄기 → 미팅 화면 꺼짐). 기간 뒤 자동 다시 켜기 없음, LIVE 실제 계정 확인 안 함 |
| 바이어 전용 체험 페이지(2026-12-06, `feature/graphite-experience`) | ✅ 로컬 DEMO 자동 검사: `/for-buyers`(DEMO 사이트에만, 영어만) → 가상 바이어(Maple Glow)로 바로 입장. 체험 중 기업 화면·역할 전환·기업 체험 메뉴 숨김, 나가기·배너는 `/for-buyers`로. 실제 가입 버튼 없음(사용자 결정), 바이어별 링크는 나중에. 실제 바이어 반응·다른 브라우저 확인 안 함 |
| 바이어에게 보낼 두 사이트 정리(2026-12-06, `feature/graphite-experience`) | 구현됨·단위 테스트 통과(DEMO E2E·배포 확인은 WORK_LOG 참고): 운영 사이트에서 가상(is_demo) 브랜드·바이어·제품을 실제 사용자에게 숨김(관리자·고정 테스트 계정은 보임, 데이터 삭제 없음)과 빈 목록 안내, 운영 테스트 로그인 끔(Vercel `TEST_LOGIN_ALLOW_HOSTED` 제거). 바이어 체험: 시작할 때 데이터 새로 만듦, 새 브랜드 요청 2건(IROUN·DANJEONG MEN), 요청·채팅·제품·회사 설명 영어, 보상 금액 숨김("출시 때 안내"), 추천 근거·요청자·검색창을 바이어 입장 문구로, AI 노트 중복·코드 노출·리드타임 정리, 회의실 대본을 미팅 브랜드에 맞춤·내 말 자막 숨김. 실제 바이어 반응 확인 안 함 |
| Semi-gloss Graphite 인증·온보딩 개편(2026-12-03, `feature/graphite-experience`) | ✅ 로컬 DEMO: 이메일 로그인·가입·비밀번호 재설정 화면, 가입 입력 검증(발송 없음), 온보딩 역할별 브랜드 패널·입력 미리보기, 임의 제품 기본값 제거, 유효한 제품 저장 후 나가기와 미완성 제품 초안 복원, 양측 동의 후 시나리오 통역 자막 확인. 실제 DEMO 화면 10장(한·영)과 사용법 투어 70장 캡처. `npm run check` Vitest 168개·Playwright E2E 20개(시각 회귀 1440/390, 키보드·접근성 검사 포함) 통과. 2026-12-04 운영 배포 READY, 새 로그인 한국어 문구 HTTP 확인. ⚠️ LIVE 가입·확인 메일·재설정 메일·실제 두 사람 통역 청취는 미검증. 운영 DB 변경은 하지 않음. 서버 초안 동기화는 별도 설계 필요 |
| DEMO 전체 흐름 (§26 1–19단계) | ✅ Playwright E2E로 실제 브라우저에서 검증 (데스크톱 + 모바일 레이아웃) |
| 매칭·상태 전이·번역 검증·추출·서비스 흐름 | ✅ Vitest 122개 테스트 통과 |
| lint / typecheck / build | ✅ 통과 |
| LIVE: 키 없을 때 설정 오류 표시·503 반환 | ✅ 검증 |
| LIVE 키 확인 (2026-11-30) | ✅ OpenAI 통역 client secret 발급(`value` 필드)·회의록 모델 JSON Schema 응답, LiveKit 서버 API, Resend 발송, Supabase 관리자 API |
| SQL Migration / seed | ✅ 실제 Supabase 프로젝트에 적용(init + grants), 카탈로그 시드 로드, publishable key 직접 접근 차단 확인 |
| LIVE: 로그인 → 대시보드 → 매칭 → 미팅 요청 저장 → 알림 | ✅ 실제 Supabase로 확인 (이메일은 Resend 테스트 도메인이라 계정 소유자 외 수신자는 `FAILED` 기록) |
| 요청 메시지 번역·한글 입력 | ✅ 국가별 기본 언어와 언어 선택, 원문 보존, LIVE 일본어·프랑스어 번역 확인. 한글 조합 보존·수동 복구 E2E 통과. 실제 OS 입력기로 자모 분리 원인 확인은 남음 |
| 로컬 임시 두 역할 로그인 | ✅ 명시적으로 활성화한 로컬 서버에서 기존 LIVE 테스트 계정으로 기업·바이어 로그인, 같은 미팅 조회, 비당사자 번역 차단 확인 |
| LIVE 첫 로그인 프로필 등록 | ✅ 실제 Supabase의 미등록 수출기업·바이어 계정으로 3단계 입력, 프로필 연결, 홈의 ‘시작하기’와 새로고침 후 유지 확인 |
| LIVE 2인 화상회의·한↔영 실시간 통역 | ✅ 독립 Chromium 세션 2개와 합성 음성으로 상대 영상, 원음·번역음 재생, 양방향 자막 저장 확인. 합성 음성에서 수량 오역을 재현했고, 해당 발화의 경고와 원문 수치 추출을 수정. 실제 장치 청취와 다양한 발화에서의 정확도는 [수동 확인 절차](docs/LIVE-INTERPRETATION.md) 참조 |
| LIVE OpenAI 회의록 | ✅ 테스트 미팅 종료 후 실제 저장 자막에서 생성, 양측 승인 표시 확인 |
| LIVE 회원가입 이메일 확인, Storage 업로드, 화면 공유, RLS 정책별 동작 | ⚠️ 앱 화면에서 실행 확인 필요 |
| 처음 쓰는 사용자 지원: 홈 '시작하기' 단계, 화면별 '이 화면 사용법', 사용법 센터 `/app/help`, AI 도우미(DEMO 안내 검색 / LIVE OpenAI) | ✅ 브라우저 확인 (LIVE 도우미 실제 OpenAI 응답 포함). 제품 등록·미팅 요청·화상회의와 통역·회의록 승인 영상 4편, 한국어·영어 자막 제공 |
| 최소 가입 후 보완: 매칭 추가 정보(회사 유형·MOQ/샘플 협의·독점 지역·국가별 등록 상태·희망 바이어 유형·실적·공개 범위), 바이어 구매 방식 | ✅ DEMO 브라우저·자동 검사. LIVE는 2026-11-30 마이그레이션 적용·기본 저장 확인(Claude Code 기록). 실제 사용자 화면 평가는 계속 필요 |
| 바이어 현재 구매 수요(등록일·최근 확인일·활성/종료) + 수요 기반 매칭(독점 지역=필수 불일치, 협의 가능=확인 필요, 미등록=탈락 아님) | ✅ Vitest·DEMO 브라우저. LIVE 마이그레이션·기본 서비스 확인(2026-11-30 Claude Code 기록). 실제 사용자 평가는 별도 |
| 항목별 검증(기업 직접 입력/증빙 제출/검증 완료/추가 확인/미확인, 출처·확인일), 관리자 검증 관리, 증빙은 소유자·관리자만 | ✅ Vitest·DEMO. LIVE 마이그레이션·기본 서비스 확인(2026-11-30 Claude Code 기록). 실제 사용자 평가는 별도 |
| 미팅 후 AI 비서(회의록 생성 직후 대화를 읽고 다음 할 일 제안: 등록 자료 보내기·견적·메시지·후속 미팅 제안은 '보내기' 확인 후 실행, 할 일·직접 하실 일(샘플 발송·없는 인증서 올리기)은 바로 등록. 주문 확정은 하지 않음) | ✅ Vitest 8개·DEMO 브라우저(제안 표시·견적 보내기)·E2E 회귀. LIVE OpenAI 도구 호출은 합성 미팅으로 확인(2026-12-01, 5개 도구 호출 모두 검증 통과). 2026-12-01 LIVE 마이그레이션 `20261201090000` 적용(서비스 키 200, publishable 키 42501 차단) 및 배포. 기존 LIVE 테스트 미팅에서 '다시 살펴보기' 확인. 2026-12-01 LIVE 합성 미팅(실제 DB·OpenAI, 이메일 끔)으로 회의록 → 자동 제안 → 메시지·견적 보내기 → 바이어 화면 수신·견적 수락 버튼·답장 → 수출기업 알림까지 확인. 사람 목소리 실제 미팅은 미확인 |
| 미팅 후 메시지·답장 자동 번역(기업은 한국어, 바이어는 자기 언어로 읽음, 원문 보기, 번역 실패 시 원문 그대로 전송) | ✅ Vitest·E2E 회귀. 2026-12-01 LIVE 마이그레이션 `20261201120000` 적용, 로컬 LIVE(실제 DB·OpenAI)에서 바이어 영어 → 기업 한국어, 기업 한국어 → 바이어 영어(숫자 유지)와 알림 본문 확인. 배포본은 로그인 없이 응답만 확인 |
| 바이어 화면 일본어(언어 전환 `日本語`, 바이어·로그인 전 화면만): 메뉴·버튼·안내·알림·추천 이유·사용법 가이드·AI 도우미 답변, 일본식 날짜·숫자, 일본어 글꼴·줄바꿈 | ✅ 2026-12-01 `npm run check`·E2E 통과, 바이어 화면 일본어 사전 누락 검사 테스트. 로컬 LIVE에서 로그인·홈·상품·상담·거래·보상·프로필·화상회의 입장 화면(데스크톱·모바일) 확인. ⚠️ 원어민 검수 전. 회의록·상품 설명 등 저장된 내용은 영어로 표시, 화상회의 통역은 한↔영만 |
| 앱다운 화면 개편(2026-12-01 사용자 요구: PPT 같지 않게): 수출기업 홈을 대시보드(숫자 요약·할 일 목록·AI 비서 한 줄 목록·다가오는 미팅·거래 현황)로, 사용법·설명 문장·'이 화면 사용법'·떠 있는 도움말·홈 '시작하기'를 화면에서 제거하고 **설정 → 사용법**에 자동 반복 영상 카드로 모음, 랜딩을 제품 화면 예시 중심으로 개편 | ✅ `npm run check`·E2E 6 통과, 로컬 화면 확인. 사용법은 실제 화면 캡처 투어(`npm run guides:capture`, 6개 × 한·영·일, 커서·강조·확대·한 줄 자막, GIF처럼 자동 반복)로 교체(2026-12-01). 미팅 상세·거래 상세 등 나머지 화면은 공통 스타일만 정리 |
| 미팅 상세 개편: 맨 위 상대·상태·일시와 상황별 주 버튼(시간 고르기/일정 확정/화상회의 입장), 오른쪽 정보 목록, 회의 후 탭(회의록·메시지·요청 내용·미팅 평가). 통역 동의는 '동의하기' 한 번(항목별 선택 가능, 저장 데이터 3필드는 동일) | ✅ 2026-12-01 `npm run check`·E2E 6 통과, 로컬 LIVE 화면 확인, 사용법 투어 재캡처. ⚠️ 동의 문구는 법률 검토 전 |
| 글로벌 B2B 개편(2026-12-02 사용자 요구): 새 팔레트(Navy·Blue)·Pretendard/Inter, 공개 홈(히어로·브랜드/바이어 가치·4단계·화면 예시·FAQ·CTA·푸터, 예시 화면은 '예시' 표기·수치 없음), 역할 먼저 고르는 가입(브랜드/바이어 → 이름·업무 이메일·비밀번호), 셀러 6단계·바이어 6단계 설정(각 단계가 기존 회사·바이어·제품 API로 저장, 진행 단계는 `onboarding_progress`에 저장해 이어하기, 건너뛰기·마지막 요약), 역할별 메뉴(셀러: 홈·바이어 탐색·저장한 바이어·매칭 관리·메시지·미팅·제품 관리·기업 프로필·매칭 조건·설정 / 바이어: Home·Discover Brands·Saved Brands·Matches·Messages·Meetings·Company Profile·Distribution Profile·Sourcing Preferences·Settings), 탐색 'AI 추천/전체' 탭, 저장한 상대(`saved_partners`), 메시지 모음, 분석 이벤트(`window.dataLayer`, 외부 전송 없음) | ✅ 2026-12-02 `npm run check`(Vitest 150)·E2E 7 통과, DEMO 브라우저에서 셀러·바이어 설정 전 과정·새로고침 이어하기·새 메뉴 화면, 375px 가로 넘침 없음 확인. 2026-12-04 운영 DB의 `onboarding_progress`·`saved_partners` 읽기 전용 조회 HTTP 200. ⚠️ LIVE 실제 계정의 진행 저장·RLS 정책·메일 후 첫 설정은 미검증; 화상회의 화면 개편·사용법 투어 재캡처는 미실행 |
| 재검수·재설계 2차(2026-12-03 사용자 요구): 사진 중심 공개 홈·역할 사진 가입, 전용 상단바(진행·저장 상태·저장 후 나가기)의 셀러·바이어 6단계 설정 재작성(브랜드 프로필·제품 사진 관리·바이어 조건 전략 화면은 실시간 미리보기/요약, AI 탐색은 실제 데이터와 근거만·점수 표시 없음, 미팅 요청은 제품·목적·첫 메시지·양국 시간·최종 확인 체크 후 발송, 나중에 하기, 실제 상태 요약), 바이어 탐색·브랜드 탐색 화면 분리 재설계, 브랜드 상세 `/app/companies/[id]`, 홈 대시보드 재구성(확인할 일·맞는 상대·내 프로필 상태·저장한 상대), 고객 화면 점수 배지 제거, 프로필 이미지 필드(`cover_url`, `logo_url`, `key_accounts`, `store_count`) | ✅ 2026-12-03 `npm run check`(Vitest 165)·E2E 13 통과, DEMO 브라우저 1440px에서 셀러 6단계(미팅 요청 발송 포함)·바이어 6단계(나중에 하기)·새로고침 유지·저장 후 나가기, 390px 홈·가입·설정·탐색 가로 넘침 없음 확인. ⚠️ 메시지·미팅·화상회의 화면 재설계는 이번 범위에서 미실행, 실제 가입 메일 후 LIVE 전체 흐름은 별도 확인 필요 |
| IRIS & PEARL 개편(2026-12-03 사용자 요구): 아이리스·펄 색 토큰(흰 65·라벤더 20·딥 10·아이리스 5, 상태 색 분리), 로고·아이콘, 전문 입력 컴포넌트(`components/ui/fields.tsx`: 52px 입력·통화 금액·수량 스테퍼·검색 콤보박스·태그·반복 입력, `media.tsx`: 로고·커버·제품 갤러리·문서 업로드, 실제 진행률), 단계 전환 "Iris Focus"(`iris-focus.tsx`, motion, 방향 인식·reduced-motion), 저장 실패 시 다음 단계로 넘어가지 않음, 셀러·바이어 6단계 재작성, 화상회의실 어두운 색을 아이리스 계열로 | ✅ DEMO 브라우저(1440·1280·390)에서 셀러·바이어 전 과정·저장 실패 차단·새로고침 이어하기·로그아웃 후 재로그인 시 설정 반복 없음, 프로덕션 빌드 프레임 기록(나가기 약 107ms, 들어오기 약 270ms, 최대 프레임 간격 18ms). 검사 결과는 아래 WORK_LOG 참고. ⚠️ 실제 기기(휴대폰)·reduced-motion 실제 설정에서의 체감, LIVE 실제 가입 후 설정, 사용법 투어 재캡처는 미확인 |
| OBSIDIAN 전면 개편(2026-12-03 사용자 요구, IRIS·Navy·Emerald·Cassis·회색 폐기): 흑백 토큰(밝은 55~60 · 블랙 40~45, 상태 색 분리, `.on-dark` 반전 스코프), 자체 브랜드 아트(`public/images/obsidian`: 두 형태가 만나는 다리, 예시 병 — 화면에 "예시 이미지" 표시), 단계 전환 "Obsidian Focus"(`components/motion/obsidian-focus.tsx`), 셀러·바이어 1~3단계 흰 입력 60% + 검은 실시간 미리보기 40%(휴대폰은 접는 검은 막대), 4~6단계 검은 제목 띠 + 흰 작업 영역, 5단계 흰 상세 + 검은 상대 요약(확인 체크 전 보내기 비활성), 6단계 "내 워크스페이스 시작하기", 공개 홈 검은 헤더·히어로, 로그인·가입 흰 폼 + 검은 이미지, 업무 화면 검은 내비 + 밝은 본문, 데모 예시 제품 이미지 흑백화 | ✅ 로컬 DEMO(개발 서버·프로덕션 빌드)에서 셀러·바이어 1→6단계를 "나중에 하기"로 끝까지, 완료 저장, 로그아웃 → 재로그인 시 설정 반복 없음, 1440·1024·768·375 가로 넘침 없음. 프로덕션 빌드 프레임 기록: 나가기 끝 130ms(실제 저장 포함)·들어오기 시작 151ms·정착 380ms·최대 프레임 간격 21ms, 이전 단계는 반대 방향 확인. `npm run check`(165 테스트)·E2E 13 통과. 2026-12-03 Vercel 배포(ba74ceb), 배포본은 공개 화면 응답만 확인. ⚠️ LIVE 실제 가입 후 설정·실제 휴대폰·reduced-motion 실제 설정·1920 전체 점검·사용법 투어 재캡처·메시지/미팅 상세/화상회의실 세부 재디자인은 미확인 |
| 관리자 데이터 내보내기(`/app/admin/export`): 표별 CSV(엑셀용, 한글 유지)·전체 JSON. 서버에서 관리자만 허용(수출기업·바이어는 403), 내려받을 때마다 감사 기록 | ✅ 2026-12-01 서비스 테스트(비관리자 거부·감사 기록), E2E(관리자 CSV 다운로드·감사 표시), 로컬 LIVE에서 수출기업 계정 403·비로그인 401 확인. ⚠️ 표당 최대 2,000행(초과 시 알림), 자동 백업은 아직 없음 |
| AI 자동 등록(카탈로그·회사소개서 PDF/이미지, 홈페이지 URL → 근거 문장과 함께 제안 → 고른 항목만 입력) | ✅ LIVE OpenAI로 공개 웹페이지 추출 확인(근거 인용·미확인 항목 비움·한영 번역 표시), SSRF 차단 확인. PDF 업로드 경로는 LIVE 미확인 |
| 화장품 전문 통역 모드(기본): 음성 인식 → 전문 통역 지시·용어집·최근 맥락·오인식 교정 번역 → 음성 합성. 용어집은 번역에만 전달하며 음성 인식에 단어 목록으로 넣지 않음. 긴 반복 용어 목록 오인식 차단 포함 | ✅ 2026-11-30 ASR 목록 유출 수정은 production UI에서 실제 발화 33개와 오탐 제거를 확인. 2026-11-30 자막·번역음 동기화 수정은 `npm run check` 통과(기존 Vitest 95개). 통역 자막·기록을 해당 TTS가 실제 재생을 시작할 때 표시하고, 음성은 순서대로 재생하며 다음 음성은 미리 준비. 수정 후 실제 사람의 청취·전체 지연 확인은 남음 |
| 미팅 후 피드백, 미팅별 운영비, 보장 정책 설정(값 미정 가능), 서비스 검증 지표(가입·확정 소요 시간, 완료율, 만족도, 미팅당 비용 등) | ✅ Vitest·DEMO. LIVE 마이그레이션·기본 서비스 확인(2026-11-30 Claude Code 기록). 실제 사용자 평가는 별도 |
| 광고 A/B 검증 랜딩 `/buyer-meeting`(페이스북 광고 A·B 공통 목적지, 출시 준비 중 사전 이용 신청): 전용 `lp_*` 테이블(세션·이벤트·신청, RLS 관리자 읽기만), 공개 API `/api/landing/{event,apply}`, UTM `utm_content=ad_a/ad_b` 구분, CTA 클릭·양식 시작·오류·신청 완료 기록, 중복·테스트·자동 제출 구분, 1년 보관 후 cron 삭제, Meta 픽셀은 ID 설정 + 방문자 동의 시에만, 개인정보처리방침 `/buyer-meeting/privacy` | ✅ 2026-12-02 Vitest 15개·E2E(데스크톱·모바일)·DEMO 브라우저(데스크톱 1024px·모바일 375px) 확인. ⚠️ **LIVE 미적용**: 마이그레이션 `20261202100000` 미적용·SQL 실행 미검증, 운영자 연락처 env(`LANDING_*`)·미팅 보장 세부 조건·Supabase 보관 지역 확인 필요, Meta 픽셀 실제 전송 미확인 |

자세한 내용은 [docs/ROADMAP.md](docs/ROADMAP.md)를 참고하세요.

## 문서
- 에이전트 작업 시작·재개는 [CLAUDE.md §9](CLAUDE.md#9-claude-code와-codex의-공통-맥락-관리), 로컬 공통 메모리 `.agent-memory/`(README·PROJECT_MEMORY·WORK_LOG, 브랜치와 무관)를 함께 확인합니다.
- [CLAUDE.md](CLAUDE.md) — 개발 규칙 (AI 코딩 도우미 포함)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/API.md](docs/API.md) · [docs/DATABASE.md](docs/DATABASE.md) · [docs/COLLABORATION.md](docs/COLLABORATION.md) · [docs/ROADMAP.md](docs/ROADMAP.md)
