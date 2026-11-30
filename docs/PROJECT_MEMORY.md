# TradeBridge 프로젝트 메모리

최종 갱신 2026-11-30 · 작성 Codex · 제품 변경 `6ef662f` · 브랜치 `feature/request-translation-testing`

## 현재 작업과 사용자 의도

맥락 공유 설정은 `feature/shared-project-memory`에서 문서 적용과 검증을 마쳤다. 공통 구조를 추가한 로컬 커밋은 `3806586`이다. AGENTS.md와 CLAUDE.md 양쪽 진입점에 동일한 읽기·갱신 절차를 연결했다. 그 문서 작업 당시 제품 코드 기준은 `e3cc2c2`였다. 이후 `f18b0be`에서 제품 작업을 재개했다. 실제 Claude Code 세션이 이 지침을 읽고 준수하는지는 아직 실행 확인하지 않았다.

현재 제품 작업은 `feature/request-translation-testing`이다. 요청 메시지 번역과 로컬 임시 두 역할 로그인을 LIVE로 확인했다. 한글 입력 조합 보존·수동 조합 복구 E2E는 통과했으며 실제 OS 입력기의 자모 분리 원인은 미확인이다. 공통 맥락 공유 설정은 유지한다.

제품은 국내 중소 화장품 수출기업과 해외 바이어의 매칭, 한국어·영어 AI 통역 화상회의, 회의록과 견적·샘플·주문 관리를 제공하는 B2B 웹앱 MVP다. 사용자는 옆에서 도와줄 사람 없이 처음 사용하는 담당자다. 차분한 화면과 쉬운 말을 유지한다.

사용자가 이번 세션에서 정한 우선순위와 미처리 요구사항은 다음과 같다.

1. 실제 사용할 수 있는 MVP와 AI 통역 정확도·지연 검증이 최우선이다. 안내 영상의 추가 작업은 우선순위가 낮다.
2. 미팅 요청을 한국어로 작성하면 수신 바이어가 사용하는 언어로 자연스럽게 번역되어야 한다. 국가별 언어를 기본값으로 선택하고 상세 화면에서 다른 언어로 바꿀 수 있게 구현했다. 기존 `Buyer.language`가 한국어면 한국어를 사용한다. 캐나다·싱가포르 등은 영어 기본값이다. 개인별 다국어 선호 저장은 아직 없다. 번역은 권한이 있는 상세 조회 시 생성하고 프로세스에 1시간 캐시하며 원문은 DB에 그대로 유지한다.
3. 요청 메시지의 한글 입력이 자모로 분리되는 현상을 해결해야 한다. 사용자가 작성한 미팅 상세에서 분리된 자모가 보이는 것을 관찰했다. 입력기·브라우저·저장 중 어디에서 생기는지는 미확인이다. 정규화만으로 해결된다고 가정하지 않는다.
4. 기업과 바이어가 임시 로그인으로 실제 흐름을 시험할 수 있어야 한다. 사용자가 간단한 임시 자격 증명을 요청했고 Codex가 기업·바이어 두 역할용 간편 진입을 제안했다. 로컬 환경에서 임시 아이디를 기존 LIVE 수출기업·바이어 테스트 계정에 연결하는 진입을 구현하고 실제 쿠키 로그인과 같은 브라우저의 두 역할 변경을 확인했다. 서버가 발급한 세션을 브라우저 Supabase에도 setSession으로 반영한다. 새 일반 계정 생성이나 기존 계정 비밀번호 변경은 하지 않았다. 자격 증명 값은 공유 기록에 남기지 않는다.
5. 사용자는 옆 브라우저에서 직접 앱을 사용하며 검증한다. 화면을 열었다는 사실과 최신 Git 코드가 그 화면에서 실행된다는 사실을 구분한다.

## 공통 지침과 문서 위치

| 내용 | 관리 위치 |
| --- | --- |
| 공통 개발 규칙과 기록 절차 | [CLAUDE.md](../CLAUDE.md) |
| Codex 진입점 | [AGENTS.md](../AGENTS.md), 공통 원본으로 연결 |
| 현재 의도·상태·다음 작업 | 이 파일 |
| 중요한 변경, 결정 이유, 실패와 검증 이력 | [WORK_LOG.md](WORK_LOG.md) |
| 기능별 검증 범위와 장기 계획 | [ROADMAP.md](ROADMAP.md), [README §7](../README.md#7-현재-구현-및-검증-상태-2026-11-30) |
| 구조·API·DB·팀 협업 | [ARCHITECTURE.md](ARCHITECTURE.md), [API.md](API.md), [DATABASE.md](DATABASE.md), [COLLABORATION.md](COLLABORATION.md) |
| 사람이 수행할 LIVE 통역 확인 | [LIVE-INTERPRETATION.md](LIVE-INTERPRETATION.md) |

## 실제 저장소와 보호할 작업

- 주 저장소는 `/Users/chi_chi/tradebridge`, 원격은 `jeongchihoon/tradebridge`다. 현재 작업은 `feature/request-translation-testing`이며 `f18b0be`의 깨끗한 작업 트리에서 시작했다. 재개할 때 현재 브랜치와 diff를 다시 확인한다.
- `stash@{0}`의 제목은 `On feature/public-pages: WIP: public pages paused for LIVE interpretation verification`이다. 로그인·랜딩 개선 6개 파일이 보관돼 있다. `src/app/page.tsx`, `src/features/auth/{auth-frame,login-view}.tsx`, `messages/{ko,en}.json`, `e2e/layout.spec.ts`다. 내용 이해 없이 적용·삭제·덮어쓰기하지 않는다. stash 번호는 바뀔 수 있으므로 제목과 diff를 대조한다.
- `feature/live-interpretation`, `feature/live-onboarding`, `feature/help-videos`, `feature/public-pages` 브랜치와 로컬 커밋이 있다. 세션 중 push는 하지 않았다. 새 에이전트는 자신의 작업만 명시적으로 stage한다.
- Codex 작업 폴더의 `work/`와 `/private/tmp/tradebridge-qa.*`에 검사·녹화용 복사본이 있다. 주 저장소와 구분하고, 임시 폴더를 유일한 인수인계 근거로 삼지 않는다.
- 세션에서 `localhost:3214`와 `localhost:3215` LIVE 서버를 사용했다. 3214에는 보관 중인 로그인·랜딩 화면이 빌드되어 있을 수 있고 3215는 별도 검사 복사본이었다. 포트 생존 여부와 빌드 기준은 재개 시 다시 확인한다. 사용 중인 서버를 임의로 종료하거나 빌드 파일을 교체하지 않는다.

## 검증된 범위와 한계

| 항목 | 실제 확인과 근거 |
| --- | --- |
| 기준 검사 | 2026-11-30 이 세션의 주 저장소 `npm run check` 통과, Vitest 59개, typecheck·lint·build 성공. 최신 UI 변경 후 DEMO Playwright 6개 통과. 요청 번역과 로컬 로그인 실제 확인 내용은 WORK_LOG 참조. |
| LIVE 로그인 | Supabase 테스트 계정으로 로그인과 홈 진입 확인. 사용자가 로그인 실패를 보고한 뒤 같은 브라우저에서 환경파일의 계정 정보로 성공했다. 이전 실패 원인은 미확정이다. |
| LIVE 화상회의·통역 | 독립 Chromium 세션 두 개, 합성 음성과 가상 카메라를 사용해 상대 영상 디코딩, 원음·번역음 재생, 양방향 자막 저장 확인. WebRTC의 `session.input_transcript.delta`, `session.output_transcript.delta`, 문자열 `delta`를 실제 관찰했다. |
| 통역 품질 | 합성 음성에서도 수량과 금액의 의미가 틀린 사례가 나왔다. `e3cc2c2`에서 숫자·단위 확인 표시와 원문 거래조건 추출을 수정했고, 기존 LIVE 자막 네 건의 재검증을 통과했다. 이는 번역 모델 자체의 정확도 개선을 입증하지 않는다. |
| 회의 종료·회의록 | 지정 테스트 미팅 종료, 실제 OpenAI 회의록 생성과 양측 승인 확인. 원래 방 `aed3d12d-01dd-42b1-a7c6-1414feb5fe5a`는 이 테스트로 완료 처리됐다. 이후 `0b30578e-ca5e-47ec-afee-f19222699943`를 수동 검증용으로 확정했다. DB 상태는 다시 조회해야 한다. |
| LIVE 온보딩 | 임시 Supabase 수출기업·바이어 계정으로 3단계 등록, 계정 연결, 홈 ‘시작하기’, 새로고침 유지 확인. 테스트 계정은 이메일 확인이 끝난 상태로 생성했으므로 가입 확인 메일 검증은 별도다. |
| 안내 영상 | DEMO 4편과 한국어·영어 자막 추가, 브라우저 로딩 확인. 사용자는 이후 영상보다 MVP·통역을 우선하라고 명시했다. |
| 미확인 | 실제 마이크·카메라와 사람의 청취, 다양한 발화의 정확도·지연, 화면 공유, 가입 확인 메일, Storage 업로드, RLS 정책별 앱 동작. 자세한 상태는 ROADMAP 참조. |

## 재개 순서

1. CLAUDE.md의 시작·재개 절차에 따라 현재 메모리, 최근 WORK_LOG, Git status·diff·stash를 읽고 관련 코드를 대조한다.
2. 제품 작업을 재개할 때는 사용자 최신 요청을 먼저 확인한다. 요청 번역과 로컬 임시 로그인은 구현·실제 확인했다. 남은 확인은 실제 OS 한글 입력기의 자모 분리 원인과 실제 마이크 통역의 품질이다. UI의 자동화된 입력·붙여넣기 성공만으로 실제 한글 입력기 문제를 해결했다고 판단하지 않는다.
3. 통역은 수량·단가·납기를 포함한 실제 발화로 두 역할을 시험하고, 원문·번역·확인 표시·음성 지연을 함께 확인한다. 이미 끝난 미팅을 재사용하지 않는다.
4. 장기 개선은 ROADMAP을 따르되 위 사용자의 최신 우선순위를 반영한다. Resend 도메인 인증은 외부 DNS 작업이 남아 있고 테스트 발신 도메인의 수신 제한이 있다.

## 환경

Node 24.22.3을 사용한다. 터미널 명령 앞에 `export PATH=$HOME/.local/node/bin:$PATH`를 둔다. Next.js 16, React 19, TypeScript, Tailwind 4, Supabase, LiveKit, OpenAI Responses·Realtime translation, Resend 구성이다.

실제 키와 테스트 비밀번호는 로컬 `.env.local`에 있다. 환경파일을 커밋하거나 내용을 기록에 복사하지 않는다. 기존 테스트 계정은 `exporter@tradebridge.test`, `buyer@tradebridge.test`, `admin@tradebridge.test`이며 비밀번호는 `TEST_ACCOUNT_PASSWORD`를 참조한다. 원래 지침의 테스트 수 41개와 미팅의 SCHEDULED 표시는 과거 시점의 기록이다.

## 현재 테스트 진입과 후속 확인

- 최신 제품 빌드는 주 저장소에서 127.0.0.1에 바인딩한 3220 포트를 사용한다. 이전 3214–3219는 최신 여부를 가정하지 않는다. 브라우저를 새 주소로 이동해 실제 로딩 여부를 확인한다.
- 로컬 임시 로그인은 LOCAL_TEST_LOGIN_ENABLED, LOCAL_TEST_LOGIN_PASSWORD, TEST_ACCOUNT_PASSWORD 설정으로만 활성화된다. 로컬 Host와 동일 Origin, DB 역할 및 10분당 10회 제한을 확인한다. Vercel에서는 활성화되지 않는다. 자격 증명 값은 사용자와 로컬 환경파일에서 확인한다.
- 소스의 새 API는 meetings.translateRequest와 auth.localTestLogin이다. DB 마이그레이션은 필요하지 않았다. 공유 op·provider·context·schema 변경이 있어 팀 리뷰 시 함께 확인한다.
- 한글 조합을 위한 es-hangul 2.4.0 의존성을 추가했다. 수동 조합 버튼은 작성 중 메시지에만 적용하며 기존 저장 원문을 변경하지 않는다. 실제 입력기 원인 해결로 확대해 기록하지 않는다.

- 최종 3220 빌드에서 바이어·기업 홈 진입, 요청 작성 중 한글 조합 복구, 일본어 번역 표시를 실제 브라우저로 확인했다. 최종 자동 검사는 Vitest 59개·DEMO E2E 6개다. 기능 변경을 로컬 커밋으로 보관하며 push하지 않는다.

## 이번 작업 인계

요청 번역·한글 입력 보존과 복구·로컬 테스트 로그인 및 검증 기록은 `6ef662f`에 커밋했다. 이 문서 갱신은 그 커밋 위치를 남기는 후속 기록이다. 제품 코드에 추가 변경은 없으며 push하지 않았다. 다음 작업은 실제 OS 한글 입력과 두 사람의 실제 마이크 통역 확인이다. 로그인·랜딩 stash는 보존 중이다.
