# 회사·담당자 확인 (Company and contact verification)

작성 2026-12-04 · Claude Code · 브랜치 `feature/graphite-experience` (HEAD `919463c` 위 미커밋 작업 트리 기준).

## 1. 무엇을 확인하나 — 두 질문을 따로

| 항목 | 질문 | 이 서비스의 방법 |
|---|---|---|
| `BUSINESS_EXISTS` 사업체 확인 | 회사가 공식 등록돼 있고 영업 중인가? | 한국: 국세청 사업자등록 상태·진위 조회(번호 + 대표자명 + 개업일). 해외: EU VAT(VIES), LEI(GLEIF). 등록부가 없으면 운영팀 확인 |
| `CONTACT_AFFILIATION` 담당자 확인 | 가입한 사람이 그 회사 소속인가? | 회사 홈페이지와 같은 도메인의 메일로 6자리 코드. 회사 메일이 없으면 재직 증빙 업로드 → 운영팀 확인 |

둘 중 하나만 확인됐다고 "확인된 회사"로 표시하지 않는다. 매출·신용도·판매 실적은 확인 대상이 아니며, 어떤 표시도 "사기 없는 거래"를 보장하지 않는다.

## 2. 다른 서비스는 어떻게 하나 (조사 요약)

- **B2B 도매 마켓플레이스(Faire, Ankorstore)**: 가입 시 사업자 정보(사업자번호·웹사이트·매장 정보)를 받고 운영팀·자동 검사로 승인한다. 결제·신용 문제는 플랫폼이 직접 지는 구조라 더 무겁게 확인한다.
  - https://www.faire.com/support/brands · https://ankorstore-support.mayday.cx/en-gb/contents/Getting-started-as-a-Retailer-iuaosVQP
- **무역 플랫폼(Alibaba Verified Supplier, tradeKorea, EC21)**: 기본 가입은 가볍게 두고, 사업자 등록 확인 + 유료 제3자 현장 실사를 별도 "인증 등급"으로 판다. 실사는 비용·시간이 커서 MVP 범위가 아니다.
  - https://seller.alibaba.com/verified-supplier · https://en.wikipedia.org/wiki/TradeKorea
- **LinkedIn 직장 확인**: 회사 도메인 메일로 받은 코드로 "그 회사 소속"을 확인한다. 이 서비스의 담당자 확인과 같은 방식이다.
  - https://www.linkedin.com/help/linkedin/answer/a1423367
- **KYB(Know Your Business) 업계 관행(Persona, 오픈소스 Ballerine)**: 공식 등록부 조회 → 자동 판정 → 애매하면 사람 검토(수동 큐) 3단 구조.
  - https://withpersona.com/blog/how-to-build-a-know-your-business-kyb-process/ · https://github.com/ballerine-io/ballerine
- **송금 사기(BEC) 경고(FBI IC3)**: 거래 사기의 큰 원인은 무료 메일·비슷한 도메인으로 담당자를 사칭하는 것이다. 그래서 무료 메일(gmail, naver 등)은 소속 증명으로 받지 않는다.
  - https://www.ic3.gov/Home/BEC
- **공식 조회 API**:
  - 국세청 사업자등록정보 진위확인 및 상태조회(공공데이터포털 15081808): `https://api.odcloud.kr/api/nts-businessman/v1/status`, `/validate`
  - EU VIES REST: `https://ec.europa.eu/taxation_customs/vies/rest-api/ms/{국가}/vat/{번호}`
  - GLEIF LEI: `https://api.gleif.org/api/v1/lei-records/{lei}`
  - 무료 메일 도메인 목록 참고: https://classic.yarnpkg.com/en/package/free-email-domains

**결론**: 처음 쓰는 사람에게 가장 쉬우면서 확실한 조합은 "이미 갖고 있는 번호(사업자등록증) + 이미 쓰는 회사 메일"이다. 휴대폰으로도 1~2분이면 끝난다. 서류 실사·유료 인증 등급은 나중 단계로 둔다.

## 3. 사용자 흐름

1. **기업 온보딩 1단계**에 사업자등록번호·대표자 이름·개업일(필수). 번호는 입력 중 `123-45-67890` 형식으로 정리되고, 국세청 검증 자리(체크 숫자)로 오타를 바로 잡는다.
2. 저장 후 **다음 단계로 바로 넘어가고, 조회는 뒤에서** 돈다(기다리지 않음).
3. **바이어 온보딩**은 회사 등록번호가 선택 항목이다. 2026-12-05부터 바이어의 나라에서 부르는 이름과 형식으로 받는다(아래 §8). 틀린 형식·체크 숫자는 입력 칸에서 바로 알려 준다.
4. **바이어의 미팅 수락**(2026-12-05): 수출기업의 요청을 수락하려면 바이어도 두 항목이 '확인 중' 이상이어야 한다. 아니면 '수락'을 누를 때 회사 확인 창이 열리고, 끝나면 바로 수락된다. 거절은 확인 없이 할 수 있다. 서버(`actOnMeeting`)에서도 같은 검사를 한다.
5. **미팅 신청 화면**: 두 항목이 '확인 중' 이상이 아니면 보내기 버튼이 잠기고 '회사 확인' 창이 열린다. 거기서 번호 입력 / 회사 메일 코드 / 서류 업로드를 바로 끝낼 수 있다.
6. **LIVE 결제 확인(관리자)**: 신청자의 두 항목이 모두 '확인 완료'여야 상대에게 요청이 전달된다.

## 4. 판정 규칙 (`src/lib/services/verify.ts`)

| 상황 | 상태 |
|---|---|
| 국세청: 계속사업자 + 대표자·개업일 일치 | VERIFIED |
| 폐업 | UNVERIFIED |
| 휴업 / 번호 없음 / 대표자·개업일 불일치 / 정보 누락 | NEEDS_CHECK (추가 확인) |
| 조회 서버 응답 지연 | EVIDENCE_SUBMITTED, 다음 화면 진입 때 다시 조회 |
| 조회할 등록부가 없는 나라 | EVIDENCE_SUBMITTED, 운영팀 확인 |
| 회사 메일 코드 확인 | VERIFIED (method `WORK_EMAIL`) |
| 서류 업로드 | EVIDENCE_SUBMITTED, 운영팀이 VERIFIED로 바꿈 |

- 코드: 6자리, 10분 유효, 5번 틀리면 무효, 1시간에 5번까지 발송, 한 번만 사용. DB에는 해시만 저장.
- 회사 홈페이지 도메인을 바꾸면 메일 확인은 다시 해야 한다. 가입 메일이 이미 회사 도메인이면 자동 확인(Supabase 이메일 확인 켜짐 전제).
- 자동 조회는 관리자가 확인 완료한 같은 값의 기록을 덮어쓰지 않는다.
- 이용자는 확인 항목을 스스로 '확인 완료'로 바꿀 수 없다(서비스 검사 + DB 쓰기 권한 회수).

## 5. 개인정보·보안

- 사업자번호·대표자명·개업일은 별도 테이블 `business_identities`(본인·관리자만 읽기, 쓰기는 서버만)에 저장한다. 회사 공개 정보(`companies`)에 넣지 않는다.
- 상대방에게는 확인 결과만 보이고, 확인한 번호·메일 주소(`checked_value`)는 숨긴다.
- 코드 메일은 Resend로 보내며 HTML은 escape.

## 6. DEMO와 LIVE

| | DEMO | LIVE |
|---|---|---|
| 사업자 조회 | 체크 숫자가 맞으면 계속사업자로 처리. `999-81-00015`는 폐업 체험 | 국세청 API (`NTS_SERVICE_KEY`) |
| 해외 조회 | 형식 검사 | VIES·GLEIF (키 불필요), 그 외는 운영팀 |
| 코드 메일 | 화면에 '데모 코드'로 표시 | Resend (`RESEND_API_KEY`, `EMAIL_FROM`) |

검증 상태(2026-12-04): Vitest 12개(`tests/verification.test.ts`)와 DEMO E2E(`e2e/demo-experience.spec.ts`), DEMO 브라우저 390px 확인.
**LIVE 미검증**: 국세청·VIES·GLEIF 실제 호출, Resend 코드 메일, (마이그레이션 `20261205090000_company_verification.sql`은 2026-12-06 운영 DB 적용 완료.)

## 7. 운영 전 할 일

1. 공공데이터포털에서 "국세청_사업자등록정보 진위확인 및 상태조회 서비스" 활용 신청 → `NTS_SERVICE_KEY` 등록 (사용자 직접).
2. Resend 발신 도메인 인증 + `EMAIL_FROM` 설정.
3. Supabase Auth "Confirm email" 켜짐 확인.
4. 마이그레이션 `20261205090000` 적용 — 2026-12-06 완료. 기존 LIVE 이용자는 확인 기록이 없으므로 다음 미팅 신청 때 확인 창이 뜬다 — 이미 아는 회사는 관리자가 확인 완료로 바꿔 둘 수 있다.
5. 나중에 검토: 휴대폰 본인확인(PASS 등)으로 대표자 본인 확인, 영국 Companies House 등 국가 등록부 추가, 유료 현장 실사 등급.

## 8. 바이어 국가별 등록번호 (2026-12-05, `src/features/verification/schemes.ts`)

사용자 요구: 바이어도 진짜로 활동하는 회사인지 확인하되, 귀찮지 않고 빨라야 한다. 바이어는 자기 나라 번호를 외우고 있거나 모든 청구서에 적혀 있으므로, **그 나라에서 부르는 이름과 형식으로 번호 하나**만 받는 것이 가장 빠르다. 서류 업로드는 회사 메일이 없을 때만 쓴다.

| 나라 | 번호 | 형식 검사 | 자동 조회 |
|---|---|---|---|
| 일본 | 法人番号 13자리 | 체크 숫자(국세청 규칙) | 운영팀(국세청 법인번호 공표 사이트). Web-API는 무료 앱 ID가 필요하고 응답 필드를 명세서에서 확인하지 못해 보류 |
| 미국 | EIN 9자리 | 형식 | 운영팀(전국 단일 등록부 없음) |
| 영국 | Companies House 번호 | 형식 | Companies House API(`COMPANIES_HOUSE_API_KEY`, 무료). 필드: `company_name`, `company_status`(`active`만 활성), 없으면 404 — 공식 명세 기준 |
| 프랑스 | SIREN 9자리 | Luhn | API Recherche d'entreprises(키 불필요). 필드: `nom_complet`, `etat_administratif`(`A` 활성/`C` 폐업). 없는 번호는 이름이 빈 결과 — 2026-12-05 실제 요청으로 확인 |
| EU 26개국 | VAT 번호(나라 접두어 자동) | 형식 | EU VIES |
| 호주 | ABN 11자리 | 체크 숫자(ATO) | 운영팀(ABN Lookup은 무료 GUID 필요, JSON 필드 미확인으로 보류) |
| 중국 | 통일사회신용코드 18자리 | 체크 문자(GB 32100-2015) | 운영팀 |
| 대만 | 統一編號 8자리 | 체크(2023 규칙) | 운영팀 |
| 태국 | 13자리 | mod 11 | 운영팀 |
| 브라질 | CNPJ 14자리 | 체크 숫자 2개 | 운영팀 |
| 뉴질랜드 | NZBN 13자리 | GS1 체크 | 운영팀 |
| 홍콩·싱가포르·베트남·말레이시아·인도네시아·필리핀·인도·UAE·사우디·캐나다·멕시코 | 각 나라 번호 | 형식 | 운영팀 |
| 그 밖의 나라 | 회사 등록번호 | 영문·숫자 4~30자 | 운영팀 |

- 어느 나라든 LEI를 대신 넣을 수 있다(GLEIF 자동 조회).
- 체크 숫자 규칙은 실제 공개 번호(국세청 자신의 법인번호 7000012050002, ATO 예시 ABN 51 824 753 556, GB 32100 예시 코드, CNPJ 예시)로 테스트한다(`tests/verification.test.ts`).
- 입력 칸 안내에 "공식 등록부에서 바로 확인" 또는 "운영팀이 공식 등록부로 확인(영업일 1일 이내)"을 나라별로 표시한다. 상대에게는 번호가 보이지 않는다.

**검증 상태**: 형식·체크 숫자·저장·수락 잠금은 자동 검사(Vitest)와 DEMO 화면으로 확인. 프랑스 조회는 응답 필드만 실제 요청으로 확인했고 앱 안에서의 LIVE 호출은 미검증. 영국은 API 키가 없어 미검증.

