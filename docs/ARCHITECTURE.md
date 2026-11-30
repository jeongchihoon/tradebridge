# Architecture

## 1. 전체 구조 — 모듈형 모놀리스

```
Browser (Next.js client components)
 ├─ UI (features/*) ── useOp / useMutate (TanStack Query)
 │                       │
 │            ApiClient (src/lib/api/client.ts)
 │              ├─ DEMO: operations[name].handler(ctx, input)  ← 브라우저 안에서 실행
 │              │         ctx.repos = memory repositories (localStorage)
 │              └─ LIVE: fetch(method, path)  ───────────────┐
 │                                                           ▼
 │                              Next.js Route Handlers (src/app/api/[...path])
 │                                buildLiveContext(): Supabase Auth → profile → Actor
 │                                Zod validate → operations[name].handler(ctx, input)
 │                                ctx.repos = Supabase repositories (service role)
 │
 ├─ VideoConferenceProvider  (DEMO_LOCAL | LIVEKIT)
 └─ TranslationProvider      (DEMO_SCENARIO | OPENAI_REALTIME_TRANSLATE | [future] PIPELINE)
```

- **하나의 서비스 레이어**(`src/lib/services`)가 모든 비즈니스 규칙과 권한 검사를 가집니다. DEMO는 이 코드를 브라우저에서, LIVE는 서버에서 실행하므로 UI·로직이 두 모드에서 동일합니다.
- **Repository 패턴**: `Repo<T>`(list/get/insert/update/remove). `memory.ts`(DEMO/테스트)와 `supabase.ts`(LIVE) 두 구현. `CompanyRepository`, `BuyerRepository`, `ProductRepository`, `MeetingRepository` 등은 `Repositories` 맵의 특수화입니다.
- **Provider/Adapter 패턴**:

| 인터페이스 | DEMO | LIVE |
|---|---|---|
| AuthProvider (세션) | `DemoSession` (sessionStorage 페르소나) | `LiveSession` (Supabase Auth 쿠키, `/api/me`) |
| NotificationProvider | `demoNotificationProvider` (SIMULATED 기록) | `createResendProvider` / 미설정 시 `noEmailProvider` (NOT_SENT) |
| SummaryProvider | `ruleSummaryProvider` (결정적 규칙) | `createOpenAISummaryProvider` (Responses API + JSON Schema) |
| AssistantProvider (도움말 AI) | `ruleAssistantProvider` (사용법 안내 키워드 검색) | `createOpenAIAssistantProvider` (사용법 안내만 근거로 답변, 일일 상한) |
| VideoConferenceProvider | `DemoVideoProvider` (로컬 카메라 미리보기 + 시뮬레이션 상대) | `LiveKitVideoProvider` |
| TranslationProvider | `DemoScenarioTranslationProvider` (스크립트 + 브라우저 TTS) | `OpenAIRealtimeTranslationProvider` (WebRTC) |

LIVE 설정값이 없으면 각 경로는 `NOT_CONFIGURED`(503)를 반환하고 UI에 표시합니다. **절대 DEMO 데이터로 대체하지 않습니다.**

## 2. 외부 API 관계

| 서비스 | 사용처 | 인증 |
|---|---|---|
| Supabase Auth | 가입/로그인, 세션 쿠키 (`@supabase/ssr`, `src/proxy.ts`가 세션 갱신) | publishable key (브라우저) |
| Supabase Postgres | 모든 데이터 (서비스 레이어 → service role) + RLS | secret key (서버) |
| Supabase Storage | 이미지(public 버킷) / 문서(private, signed URL) | secret key (서버, `/api/uploads`) |
| LiveKit | 1:1 화상회의 | `/api/livekit/token` 서버 발급 JWT (2h, 단일 룸) |
| OpenAI Realtime Translation | 실시간 통역 | `/api/translation/session` 서버 발급 client secret |
| OpenAI Responses | 회의록 | 서버 |
| Resend | 이메일 알림 | 서버 |

## 3. 양방향 통역 기술 구조 (LIVE)

```
 Exporter browser (ko)                          Buyer browser (en)
 ┌───────────────────────────┐                 ┌───────────────────────────┐
 │ mic(ko) ──publish──► LiveKit ◄──publish── mic(en)                        │
 │                           │                 │                           │
 │ remote ORIGINAL en track  │                 │ remote ORIGINAL ko track  │
 │   ├─► <audio> 원음 (볼륨A) │                 │   ├─► <audio> 원음 (볼륨A) │
 │   └─► clone ─► OpenAI     │                 │   └─► clone ─► OpenAI     │
 │        session (→ ko)     │                 │        session (→ en)     │
 │        ├─ translated audio ─► <audio> 번역음 (볼륨B, 로컬 재생만)          │
 │        └─ transcript deltas ─► DeltaSegmenter ─► POST transcripts        │
 └───────────────────────────┘                 └───────────────────────────┘
```

- **언어 방향마다 별도 세션**: 각 브라우저는 "상대방 → 나" 방향 하나만 담당 (`gpt-realtime-translate`, `audio.output.language` = 내 언어).
- 입력은 **상대방의 원본 마이크 트랙**만 (LiveKit `Track.Source.Microphone`). 번역 음성은 로컬 `<audio>`로만 재생되고 LiveKit에 publish되지 않으며 다시 번역 입력으로 쓰이지 않습니다 → 피드백 루프·중복 재생 방지.
- 원음/번역음은 별도 `<audio>` 요소로 각각 볼륨 조절 + "전환" 버튼.
- 브라우저는 OpenAI API 키를 받지 않습니다. 서버가 참가자·상태·양측 동의·일일 상한을 확인한 뒤 단기 client secret만 발급합니다.
- 상태: `CONNECTING → CONNECTED ⇄ TRANSLATING`, 입력 대비 출력 지연 3.5초 초과 시 `DELAYED`, 연결 실패 시 지수 백오프로 최대 3회 `RECONNECTING`, 이후 `ERROR`. 통역 오류여도 화상회의는 유지됩니다. 종료 시 `session.close` 전송, data channel·peer connection·복제 트랙·타이머·리스너를 정리합니다.
- 문서에 transcript "done" 이벤트가 없어 `DeltaSegmenter`가 1.2초 무음 후 세그먼트를 확정합니다(휴리스틱, 조정 가능).

## 4. 화장품·무역 특화 검증 파이프라인

공식 문서상 `gpt-realtime-translate`는 사용자 프롬프트·용어집을 지원하지 않습니다. 그래서 **번역 후 검증**을 합니다:

1. **미팅별 용어 사전** (`features/glossary/build.ts`): 브랜드, 제품명, 용량 + 기본 사전(성분·산업·무역·인증, 관리자 편집 가능). 미팅 시작 시 생성·저장.
2. **세그먼트 검증** (`features/translation/verify.ts`), 원문 대비 번역문:
   - 수치(한국어 `1만 5천`, `5백만` 등 파싱) 불일치 — 10배/100배 자릿수 오류 별도 표시
   - 통화, 인코텀즈, 기간 단위(4주↔4 days), 날짜(3월 15일↔March 15)
   - 용어 누락 / 알려진 오역(`avoid`) → 정정 자막 생성
3. **거래조건 추출** (`features/translation/extract.ts`): 화자의 **원문**에서만 MOQ·단가·통화·수량·인코텀즈·납기·리드타임·결제·샘플·서류·독점 추출 → `CANDIDATE`, 원문 세그먼트 링크, 양측 확인 시 `CONFIRMED`.
4. **회의록**: 규칙 기반(DEMO) 또는 OpenAI(LIVE). 수치·합의는 추출기 결과만 사용, 모든 항목에 출처 segment id.

모든 검증 결과는 "오류 후보"이며 확정 사실로 표시하지 않습니다.

### 화장품 전문 통역 모드 (구현됨, 2026-11-30) — ASR → 용어 인지 MT → 검증 → TTS
`gpt-realtime-translate`는 지시·용어집을 받지 않아 실제 두 사람 시험에서 화장품 용어(세럼, 나이아신아마이드)가 음성 인식 단계에서 틀렸다. 그래서 같은 `TranslationProvider` 인터페이스로 `SpecialistInterpretingProvider`(`PIPELINE_ASR_MT_TTS`)를 추가했고 방 화면에서 기본값이다.
1. 브라우저가 상대 원본 마이크 트랙을 OpenAI **실시간 전사** 세션(WebRTC, `gpt-4o-transcribe`)에 보낸다. 세션은 서버(`/api/translation/specialist/session`)가 만들며 미팅 이름·용어집·화장품·무역 우선 단어를 `prompt`(최대 1,024자)로 준다. `gpt-realtime-whisper`는 prompt를 거부한다(실측).
2. 문장이 끝나면(`conversation.item.input_audio_transcription.completed`) `/api/translation/specialist/translate`가 화장품 B2B 통역 지시 + 용어집 + 알려진 오인식 목록 + 최근 대화로 번역한다(`gpt-5.4-mini`, 추론 none). 숫자·단위·통화·인코텀즈 유지, 확신 없는 단어는 [?]. 말한 언어를 자동 감지하므로 바이어가 한국어로 말해도 된다.
3. `/api/translation/specialist/speech`가 번역문을 `gpt-4o-mini-tts`로 합성하고, 듣는 사람 브라우저에서만 재생한다(LiveKit에 publish 안 함).
4. 저장·검증은 기존과 같이 `transcripts.add` → `verify.ts`.
세 라우트 모두 참가자·진행 중·양측 동의·일일 상한을 확인한다. 모델은 `OPENAI_SPECIALIST_TRANSCRIBE_MODEL`, `OPENAI_SPECIALIST_MODEL`, `OPENAI_TTS_MODEL`, `OPENAI_TTS_VOICE`로 바꿀 수 있다.

### (이전 메모) 향후 확장: ASR → 용어 인지 MT → 검증 → TTS
`TranslationProvider` 인터페이스(`kind: "PIPELINE_ASR_MT_TTS"`)로 추가합니다. 같은 `segment`/`caption`/`audio` 이벤트를 내보내면 UI·저장·검증은 그대로이며, `usage_logs`와 세그먼트 `offsetMs`로 두 방식의 지연·정확도(검증 이슈 수)를 비교할 수 있습니다.

## 5. DEMO와 LIVE 차이

| 항목 | DEMO | LIVE |
|---|---|---|
| 데이터 | 브라우저 localStorage (탭 간 공유) | Supabase Postgres |
| 로그인 | 페르소나 선택 (비밀번호 없음) | Supabase Auth (이메일·비밀번호) |
| 권한 검사 | 서비스 레이어 (동일 코드) | 서비스 레이어 + RLS |
| 화상회의 | 로컬 카메라 미리보기 + 시뮬레이션 상대 | LiveKit |
| 통역 | 스크립트 시나리오 + 브라우저 TTS | OpenAI Realtime Translation |
| 회의록 | 규칙 기반 | OpenAI Responses |
| 이메일 | `SIMULATED` 이력만 | Resend 발송 |
| 응답기한 만료·리마인더 | 목록 조회 시 sweep | Vercel Cron `/api/cron/sweep` |
| 파일 | data URL (400KB 제한) | Supabase Storage (10MB 제한) |

## 6. 데이터 흐름 예 — 미팅 요청
1. UI `MeetingRequestDialog` → `useMutate("meetings.request")`
2. DEMO: 브라우저에서 / LIVE: `POST /api/meeting-requests` → Zod 검증
3. `services/meetings.requestMeeting`: 당사자 확인, 상대방 승인·미팅 가능 여부, 중복 활성 요청 차단, 미래 시간 검증, 응답 기한 계산, 바이어 `stats.requestsReceived` 증가
4. `notify()` → 알림 저장 + NotificationProvider(이메일 SIMULATED / Resend)
5. 쿼리 무효화 → 화면 갱신 (DEMO 다른 탭은 `storage` 이벤트로 갱신)
