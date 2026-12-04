# API

모든 데이터 API는 `src/lib/api/operations.ts` 한 곳에 정의됩니다 (이름 · 메서드 · 경로 · Zod 입력 · 서비스 핸들러).

- **LIVE**: 브라우저 → `/api/...` → `src/app/api/[...path]/route.ts`가 경로를 op로 매칭 → 인증 → Zod 검증 → 서비스(권한 검사) → JSON
- **DEMO**: 같은 op 핸들러를 브라우저에서 직접 실행 (데이터는 localStorage). 서버 데이터 API는 `400 DEMO_MODE_CLIENT_STORE`를 반환합니다.
- GET/DELETE 입력은 경로 파라미터 + `?input=<JSON>` 쿼리, POST/PATCH는 JSON 본문.
- 표는 `npx tsx scripts/print-api-table.ts`로 재생성합니다.

## 인증 · 권한
- 세션: Supabase Auth 쿠키(`@supabase/ssr`). 서버는 `auth.getUser()`로 JWT를 검증하고 `profiles`에서 역할을 읽습니다 (클라이언트가 보낸 역할은 신뢰하지 않음).
- 권한은 각 서비스 함수가 검사합니다: 기업 소유(`ownsCompany`), 바이어 본인(`ownsBuyer`), 미팅/거래 당사자(`partyOf`, `assertPartyOrAdmin`), 관리자(`requireRole("ADMIN")`).
- 승인되지 않은 기업·바이어와 비공개 제품은 본인·관리자 외에 조회되지 않습니다 (`NOT_FOUND`).

## 오류 형식
```json
{ "error": { "code": "INVALID_TRANSITION", "message": "Meeting cannot move from REQUESTED to COMPLETED", "details": { "from": "REQUESTED", "to": "COMPLETED" } } }
```

| code | HTTP | 의미 |
|---|---|---|
| UNAUTHENTICATED | 401 | 로그인 필요 / cron secret 불일치 |
| FORBIDDEN | 403 | 권한 없음, 동의 미완료 |
| NOT_FOUND | 404 | 없음 또는 접근 불가 |
| VALIDATION | 400 | Zod 검증 실패 (`details` = flatten 결과) |
| INVALID_TRANSITION | 409 | 허용되지 않는 상태 변경 |
| CONFLICT | 409 | 중복 (활성 미팅, 용어 등) |
| RATE_LIMITED | 429 | 일일 통역/요약 상한 초과 |
| NOT_CONFIGURED | 503 | LIVE 외부 서비스 미설정 |
| DEMO_MODE_CLIENT_STORE | 400 | DEMO에서 서버 데이터 API 호출 |
| UPSTREAM | 502 | DB/외부 API 오류 |
| INTERNAL | 500 | 기타 (상세 미노출) |

## 데이터 API (operations)

| Method | Path | Operation | Input fields |
|---|---|---|---|
| `GET` | `/api/me` | `me` | - |
| `GET` | `/api/companies` | `companies.list` | - |
| `GET` | `/api/companies/:id` | `companies.get` | id |
| `POST` | `/api/companies` | `companies.create` | name, nameEn, brandName, logoUrl, description, descriptionEn, location, foundedYear, … |
| `PATCH` | `/api/companies/:id` | `companies.update` | name, nameEn, brandName, logoUrl, description, descriptionEn, location, foundedYear, … |
| `GET` | `/api/buyers` | `buyers.list` | - |
| `GET` | `/api/buyers/:id` | `buyers.get` | id |
| `POST` | `/api/buyers` | `buyers.create` | companyName, country, website, buyerType, description, distributionCountries, channels, brandsCarried, … |
| `PATCH` | `/api/buyers/:id` | `buyers.update` | companyName, country, website, buyerType, description, distributionCountries, channels, brandsCarried, … |
| `GET` | `/api/products` | `products.list` | companyId, q, category, includePrivate |
| `GET` | `/api/products/:id` | `products.get` | id |
| `POST` | `/api/products` | `products.create` | name, nameEn, brand, category, description, descriptionEn, keyIngredients, fullIngredients, … |
| `PATCH` | `/api/products/:id` | `products.update` | name, nameEn, brand, category, description, descriptionEn, keyIngredients, fullIngredients, … |
| `DELETE` | `/api/products/:id` | `products.delete` | id |
| `GET` | `/api/favorites` | `favorites.list` | - |
| `POST` | `/api/favorites` | `favorites.toggle` | productId |
| `GET` | `/api/onboarding` | `onboarding.get` | — (EXPORTER/BUYER: 본인 설정 진행, 없으면 null) |
| `PATCH` | `/api/onboarding` | `onboarding.save` | step(0–5), done?(단계 키[:skipped]), completed? |
| `GET` | `/api/saved-partners` | `saved.list` | — (본인이 저장한 상대) |
| `POST` | `/api/saved-partners` | `saved.toggle` | kind(BUYER\|COMPANY), targetId — 셀러는 바이어, 바이어는 브랜드만, 승인된 상대만 |
| `GET` | `/api/matches/buyers` | `matches.buyers` | companyId, productId |
| `GET` | `/api/matches/companies` | `matches.companies` | - |
| `GET` | `/api/matches/detail` | `matches.detail` | buyerId, companyId, productId |
| `GET` | `/api/matches` | `matches.list` | - |
| `POST` | `/api/matches` | `matches.create` | companyId, buyerId, productId, note |
| `GET` | `/api/meetings` | `meetings.list` | - |
| `GET` | `/api/meetings/:id` | `meetings.get` | id |
| `POST` | `/api/assistant` | `assistant.ask` | question, page, history |
| `POST` | `/api/profile-extract` | `profiles.extract` | kind, url \| file — 제안만 반환, 저장 안 함 |
| `GET` | `/api/buyer-demands` | `demands.list` | buyerId? |
| `POST` | `/api/buyer-demands` | `demands.create` | buyerId, title, categories, countries, channels, priceRange, quantity, quantityUndecided, orderPurpose, trialQuantityLimit, timing, requiredCertifications, notes, status |
| `PATCH` | `/api/buyer-demands/:id` | `demands.update` | 위 필드 일부, reconfirm |
| `GET` | `/api/verifications` | `verifications.list` | subjectType?, subjectId? |
| `POST` | `/api/verifications` | `verifications.upsert` | subjectType, subjectId, item, status, source, evidence, note — 소유자는 SELF_REPORTED/EVIDENCE_SUBMITTED만 |
| `GET` | `/api/meeting-feedback` | `feedback.list` | meetingId? (관리자는 전체) |
| `POST` | `/api/meeting-feedback` | `feedback.submit` | meetingId, meetingHeld, matchFit, translationQuality, translationProblems, comment |
| `PATCH` | `/api/admin/meetings/:id/ops-cost` | `meetings.opsCost` | opsCostUsd (관리자) |
| `POST` | `/api/meeting-requests` | `meetings.request` | companyId, buyerId, productIds, message, proposals, replacementForMeetingId |
| `POST` | `/api/meetings/:id/confirm-payment` | `meetings.confirmPayment` | id, reference (관리자만, 실제 외부 결제 확인 뒤 입력) |
| `POST` | `/api/meetings/:id/request-translation` | `meetings.translateRequest` | id, language(선택). 참가자·관리자만 원문 번역 조회 |
| `POST` | `/api/auth/local-test-login` | `auth.localTestLogin` | account, password. 명시적으로 활성화한 로컬 서버의 임시 테스트 로그인 |
| `POST` | `/api/testing/quick-meeting` | `testing.quickMeeting` | (없음) — 임시 로그인이 켜진 서버에서만, 테스트 계정 두 개(한울랩↔Maple Glow)가 바로 들어갈 확정 회의를 찾거나 만들어 반환 |
| `POST` | `/api/testing/end-meeting` | `testing.endMeeting` | (없음) — 테스트 전용. 테스트 계정이 로그아웃할 때 열린 테스트 회의를 종료(완료/취소, 삭제 아님)해 다음 로그인이 새 회의로 시작되게 함 |
| `POST` | `/api/meetings/:id/actions` | `meetings.act` | id, action, proposalId, proposals, reason, noShowParty |
| `GET` | `/api/meetings/:id/replacements` | `meetings.replacements` | id |
| `GET` | `/api/meetings/:meetingId/messages` | `messages.list` | meetingId |
| `POST` | `/api/meetings/:meetingId/messages` | `messages.send` | meetingId, body |
| `GET` | `/api/meetings/:meetingId/consents` | `consents.list` | meetingId |
| `POST` | `/api/meetings/:meetingId/consents` | `consents.set` | meetingId, transcription, storeTranscript, aiSummary |
| `GET` | `/api/meetings/:meetingId/glossary` | `glossary.meeting` | meetingId |
| `GET` | `/api/meetings/:meetingId/transcripts` | `transcripts.list` | meetingId |
| `POST` | `/api/meetings/:meetingId/transcripts` | `transcripts.add` | meetingId, speakerRole, sourceLang, sourceText, translatedText, offsetMs |
| `GET` | `/api/meetings/:meetingId/issues` | `issues.list` | meetingId |
| `PATCH` | `/api/translation-issues/:id` | `issues.setStatus` | id, status |
| `GET` | `/api/meetings/:meetingId/terms` | `terms.list` | meetingId |
| `POST` | `/api/meetings/:meetingId/terms` | `terms.extract` | meetingId |
| `PATCH` | `/api/trade-terms/:id` | `terms.confirm` | id, accept, value |
| `GET` | `/api/meetings/:meetingId/summary` | `summary.get` | meetingId |
| `POST` | `/api/meetings/summary` | `summary.generate` | meetingId |
| `PATCH` | `/api/summaries/:id` | `summary.update` | id, patch |
| `POST` | `/api/summaries/:id/approve` | `summary.approve` | id |
| `GET` | `/api/agent/suggestions` | `agent.list` | meetingId? (수출기업 본인 회사 것만, 바이어는 빈 목록) |
| `POST` | `/api/agent/suggestions/:id` | `agent.act` | id, decision(accept/dismiss), edits?(messageEn, unitPrice, quantity, slots) |
| `POST` | `/api/meetings/:meetingId/agent` | `agent.run` | meetingId (회의록이 있어야 함, '다시 살펴보기') |
| `GET` | `/api/deals` | `deals.list` | - |
| `GET` | `/api/deals/:id` | `deals.get` | id |
| `POST` | `/api/deals` | `deals.create` | companyId, buyerId, productIds, title, meetingId |
| `PATCH` | `/api/deals/:id/stage` | `deals.stage` | id, stage, closedReason, note |
| `PATCH` | `/api/deals/:id/terms` | `deals.terms` | id, keyTerms |
| `POST` | `/api/deals/:id/notes` | `deals.note` | id, body, file |
| `GET` | `/api/tasks` | `tasks.list` | - |
| `POST` | `/api/tasks` | `tasks.create` | dealId, meetingId, title, ownerRole, dueDate |
| `PATCH` | `/api/tasks/:id` | `tasks.update` | id, done, title, dueDate |
| `DELETE` | `/api/tasks/:id` | `tasks.delete` | id |
| `GET` | `/api/samples` | `samples.list` | - |
| `POST` | `/api/samples` | `samples.create` | productId, quantity, shippingAddress, note |
| `PATCH` | `/api/samples/:id` | `samples.status` | id, status, trackingNo |
| `GET` | `/api/quotations` | `quotes.list` | - |
| `POST` | `/api/quotations` | `quotes.create` | productId, quantity, targetPrice, currency, incoterm, destination, note |
| `PATCH` | `/api/quotations/:id` | `quotes.respond` | id, status, quotedUnitPrice, quotedLeadTimeDays, validUntil |
| `GET` | `/api/rewards` | `rewards.list` | - |
| `POST` | `/api/admin/rewards/:id` | `rewards.act` | id, action, paymentReference, note |
| `GET` | `/api/notifications` | `notifications.list` | - |
| `PATCH` | `/api/notifications/:id` | `notifications.read` | id |
| `POST` | `/api/notifications/read-all` | `notifications.readAll` | - |
| `GET` | `/api/glossary` | `glossary.list` | - |
| `POST` | `/api/admin/glossary` | `glossary.create` | ko, en, aliases, avoid, description, category |
| `PATCH` | `/api/admin/glossary/:id` | `glossary.update` | ko, en, aliases, avoid, description, category, id |
| `DELETE` | `/api/admin/glossary/:id` | `glossary.delete` | id |
| `GET` | `/api/settings` | `settings.get` | - |
| `PATCH` | `/api/admin/settings` | `settings.update` | matchingWeights, rewardPolicy, defaultResponseHours |
| `POST` | `/api/admin/approvals` | `admin.approval` | targetType, id, approvalStatus, verificationStatus, partnerStatus, note |
| `GET` | `/api/admin/stats` | `admin.stats` | - |
| `GET` | `/api/admin/audit` | `admin.audit` | - |
| `GET` | `/api/admin/export` | `admin.exportSummary` | - (관리자 전용, 표별 행 수) |
| `GET` | `/api/admin/export/:table` | `admin.exportTable` | `table` (관리자 전용, 감사 기록 `data.export`) |
| `POST` | `/api/admin/sweep` | `admin.sweep` | - |
| `POST` | `/api/demo/consent` | `demo.simulateCounterpartConsent` | meetingId | DEMO only

## 외부 연동 전용 엔드포인트

| Method | Path | 권한 | 설명 |
|---|---|---|---|
| `POST` | `/api/livekit/token` | 미팅 당사자, 미팅 SCHEDULED/IN_PROGRESS | `{ meetingId }` → `{ token, url, room }` (2h, 단일 룸, `usage_logs` 기록) |
| `POST` | `/api/translation/session` | 당사자 + IN_PROGRESS + 양측 동의 + 일일 상한 | `{ meetingId, targetLang }` → `{ clientSecret, expiresAt, model }` (OpenAI client secret) |
| `POST` | `/api/translation/verify` | 공개(무상태) / meetingId 사용 시 LIVE 로그인 | `{ sourceText, translatedText, sourceLang, meetingId? }` → `{ issues[], correctedText }` |
| `POST` | `/api/meetings/summary` | 당사자 + 양측 저장·요약 동의 + 일일 상한 | `{ meetingId }` → MeetingSummary (op `summary.generate`) |
| `GET` | `/api/integrations/health` | LIVE: 관리자 | 서비스별 `configured`, 누락 변수 **이름**, Supabase 도달 여부. 키 값은 반환하지 않음 |
| `POST` | `/api/uploads` | 로그인 (LIVE) | multipart `file`, `kind=image|document` → FileRef. MIME·10MB 제한 |
| `GET` | `/api/cron/sweep` | `Authorization: Bearer $CRON_SECRET` | 응답 기한 만료 처리 + 24h 리마인더 + 보관 기한이 지난 랜딩 신청·방문 기록 삭제 |
| `POST` | `/api/landing/event` | 공개(로그인 없음), IP당 분당 60회 | 랜딩 A/B 퍼널 이벤트 `{ sessionId, visitorId, utm, event: page_view\|cta_click\|form_start\|form_error, ctaLocation? }` → `{ ok }`. 개인정보 없음 |
| `POST` | `/api/landing/apply` | 공개(로그인 없음), IP당 10분 8회, 같은 출처만 | 사전 이용 신청 `{ ...context, fields, privacyVersion, website, elapsedMs }` → `{ ok, id, duplicate }`. 검증 실패 시 `VALIDATION` + `details.fields` |

## 주요 상태 전이
- 미팅: `REQUESTED → ACCEPTED → SCHEDULED → IN_PROGRESS → COMPLETED`, 분기 `DECLINED / RESCHEDULE_REQUESTED / CANCELLED / NO_SHOW / EXPIRED` (표: `src/features/meetings/state-machine.ts`)
- 수락·거절·재제안은 마지막 제안을 받은 쪽만 가능. 일정 확정은 ACCEPTED 이후 양측 모두 가능.
- 거래: `MEETING_DONE … ORDER_CONFIRMED → CLOSED`. 이벤트 기반 자동 진행은 앞으로만, 주문 확정은 양측 확인 필요, 종료는 WON/LOST 사유 필수.
- 보상: `PENDING_ATTENDANCE → ELIGIBLE → APPROVED → PAID` (+ `VOID`), 지급 완료는 수동 지급 참조번호 필수.
