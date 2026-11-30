# LIVE 화상회의와 AI 통역 확인

1. TradeBridge를 LIVE로 실행합니다. Chrome 일반 창에서 `exporter@tradebridge.test`, 시크릿 창에서 `buyer@tradebridge.test`로 로그인합니다. 비밀번호는 각자의 로컬 `.env.local`에 있는 `TEST_ACCOUNT_PASSWORD`를 사용합니다.
2. 두 창에서 같은 확정 미팅의 **화상회의 입장**을 엽니다. 수동 확인용 방은 `/app/meetings/0b30578e-ca5e-47ec-afee-f19222699943/room`입니다. 이 미팅이 끝났다면 수출기업이 Maple Glow Distribution에 새 테스트 미팅을 요청하고 바이어가 수락해 일정을 확정합니다. 방 주소 끝에 `?debugInterpretation=1`을 붙이고 개발자 도구의 Console에서 `TradeBridge`를 검색합니다.
3. 두 창에서 **음성 인식·자막·AI 통역 처리**, **자막(텍스트) 저장**, **AI 회의록 생성**을 켜고 각각 **동의 저장**을 누릅니다. 카메라와 마이크를 허용한 뒤 **미팅 입장**을 차례로 누릅니다. 이어폰을 쓰고, 같은 기기에서 확인한다면 한 번에 한쪽만 말합니다.
4. 상대 영상이 보이고 원음이 들리는지 확인합니다. 두 창에서 **AI 통역 OFF**를 눌러 통역을 켭니다. **통역 준비됨** 상태에서 수출기업은 “최소 주문 수량은 천오백 개이고 납기는 4주입니다”, 바이어는 “Our target price is three dollars and fifty cents per unit”처럼 번갈아 말합니다. 상대 창에 **통역 중**이 표시되고, 상대 언어 자막과 번역음이 함께 나오는지 확인합니다. 필요하면 **원음** 볼륨을 내려 번역음만 들어 봅니다.
5. 말이 끝나면 두 창의 **자막** 탭에 원문과 번역이 남는지 확인합니다. 숫자나 단위가 실제 발언과 다를 경우 확인 표시가 붙는지 살펴봅니다. 두 창에서 자막 저장을 확인한 뒤 한쪽에서 **종료**를 누릅니다.
6. 미팅 상세의 **회의록**에서 **AI 회의록 생성**을 누릅니다. 수량·납기·단가와 출처를 확인한 뒤 두 창에서 각각 **승인**을 누릅니다. 상대 창에 이전 상태가 남아 있으면 미팅 상세를 다시 열거나 새로고침합니다. **양측 승인** 표시로 확인합니다.

| 콘솔 항목 | 확인할 값 |
| --- | --- |
| `room token request`, `room state`, `remote track subscribed` | `200`, `connected`, 상대방 마이크와 카메라 트랙 |
| `session request`, `SDP exchange`, `data channel open` | 두 요청의 `200`과 데이터 채널 연결 |
| `data channel event` | `session.input_transcript.delta`와 `session.output_transcript.delta`의 `deltaType: string`. `elapsedMs`는 서버 기준 시간이며 여러 이벤트에서 반복될 수 있습니다. `deltaGapMs`는 브라우저가 이벤트를 받은 간격입니다. |
| `translated audio track`, `output_audio_buffer.started` | 번역 음성은 WebRTC 오디오 트랙으로 들어옵니다. 실제로 들리는지는 브라우저에서 **번역음**을 올려 확인합니다. |
| `segment finalized`, `transcript checked` | 원문과 번역의 글자 수, 마지막 이벤트 이후 경과 시간, 실제 저장 여부(`persisted`)와 확인 표시 수(`issues`) |

두 자막이 모두 도착한 구간은 마지막 조각 이후 1.2초가 지나면 마무리합니다. 한쪽 자막만 있으면 5초 동안 상대 자막을 기다립니다. 콘솔에는 상태와 타이밍만 기록합니다.

## 합성 음성에서 재현된 사례

| 원문과 번역 | 확인 결과 |
| --- | --- |
| `천오백 개` → `1.5 billion units` | 수량 `1,500`과 `1,500,000,000`의 차이를 표시 |
| `fifteen hundred bottles` → `1,500달러짜리 병` | 원문의 수량이 번역에서 금액으로 바뀌었다고 표시 |
| `4주` ↔ `four weeks`, `3달러 50센트` ↔ `$3.50` | 같은 기간과 금액으로 판단 |

번역음과 자막은 먼저 전달됩니다. 확인 표시는 발화 구간이 저장될 때 붙습니다. 수량·가격·납기는 원문과 대조해 양쪽에서 확인해 주세요.
