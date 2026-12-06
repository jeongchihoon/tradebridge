# 사진 제작 안내 (ChatGPT 이미지)

사용자 지시(2026-12-05)에 따라 사이트의 사진을 모두 새로 만듭니다. 사진은 운영자가 ChatGPT로 만들고, 코드는 사진이 들어갈 자리(슬롯)를 미리 정해 둡니다. 슬롯 목록과 문구의 원본은 `src/features/brand/photos.ts`입니다. 슬롯이 바뀌면 이 문서도 함께 고칩니다. 두 파일이 서로 맞는지는 `tests/brand-cards.test.ts`가 검사합니다.

## 1. 크기와 비율

| 쓰는 곳 | 비율 | ChatGPT에 요청할 크기 |
|---|---|---|
| 가입·로그인 오른쪽 패널, 홈 맨 위, 홈 바이어·미팅 사진 | 3:2 가로 | **1536×1024** |
| 홈 브랜드 사진(`home-brands`) | 1:1 | **1024×1024** |

- 화면에는 사진을 같은 비율로 보여 주므로 잘리지 않습니다. 다른 비율로 만든 사진은 가져오기 스크립트가 받지 않습니다.
- 흑백 처리나 파란 필터는 넣지 않습니다. 브랜드 색(블루 건메탈)과 어울리는 느낌은 필터가 아니라 장소와 빛으로 냅니다.

## 2. 사진이 움직이는 방식

- 화면마다 사진이 3~5장 있습니다. 첫 사진은 맨 왼쪽에 놓입니다.
- 3.2초마다 다음 사진이 앞 사진 위에 한 칸 오른쪽으로 겹쳐 올라옵니다.
- 아래 깔린 사진은 **왼쪽 가장자리 약 40~80px만** 보입니다. 그래서 사진 왼쪽 끝에도 색과 형태가 조금 있으면 겹친 모습이 좋아 보입니다.
- 맨 위 사진의 **아래쪽 약 40%에 흰 글씨**(작은 제목 + 2~3줄 문구)가 올라갑니다. 그래서 사진 아래쪽은 단순하고 조금 어두워야 합니다. 프롬프트에 이 조건을 넣어 두었습니다.

## 3. 모든 사진에 공통으로 지킬 것

공통 조건은 아래 각 프롬프트 끝에 이미 넣어 두었습니다. 각 블록을 그대로 복사해 붙여 넣으면 됩니다.

- 글자, 로고, 상표, 워터마크, 읽을 수 있는 간판이 없어야 합니다.
- 화장품 용기에는 라벨이 없어야 합니다. 실제 브랜드 제품처럼 보이면 안 됩니다.
- 사람은 뒷모습, 옆모습, 손 위주로 보여 줍니다. 실제 고객이나 실제 회사처럼 보이게 하지 않습니다.
- 실사 광고 사진처럼, 차분하고 고급스럽게 만듭니다. 네온, 홀로그램, 지구본, 과한 반사광은 넣지 않습니다.

## 4. 만든 사진을 넣는 법

1. ChatGPT에서 사진을 내려받습니다.
2. 사진을 이 대화에 올리거나 파일 위치를 알려 주세요.
3. 아래 명령을 실행합니다. 슬롯이 새 사진으로 바뀌고 출처 기록(`public/images/brand/CREDITS.md`)도 함께 추가됩니다.

```bash
npm run photos:import -- <사진 파일> <슬롯 이름>
```

## 5. 슬롯과 프롬프트 (모두 49장)

| 화면 | 장수 | 슬롯 |
|---|---|---|
| 공개 홈 맨 위 (플랫폼 홍보) | 5 | home-1 ~ home-5 |
| 공개 홈 본문 | 3 | home-brands(1:1), home-buyers, home-meeting |
| 로그인 | 3 | login-1 ~ login-3 |
| 가입 첫 화면 (세계·미래 + 홍보) | 5 | role-1 ~ role-5 |
| 수출기업 계정 만들기 | 4 | account-seller-1 ~ 4 |
| 수출기업 ① 회사 정보 (세계·미래 + 홍보) | 5 | seller-company-1 ~ 5 |
| 수출기업 ② 제품 | 4 | seller-product-1 ~ 4 |
| 수출기업 ③ 희망 시장 | 5 | seller-market-1 ~ 5 |
| 바이어 계정 만들기 | 3 | account-buyer-1 ~ 3 |
| 바이어 ① 회사 정보 | 4 | buyer-company-1 ~ 4 |
| 바이어 ② 판매처 | 5 | buyer-channel-1 ~ 5 |
| 바이어 ③ 찾는 제품 | 3 | buyer-sourcing-1 ~ 3 |

각 슬롯 아래 "문구"는 사진 위에 올라갈 글입니다. 사진에는 글자를 넣지 않습니다.

### 공개 홈 맨 위 — 플랫폼 홍보

#### home-1 · 문구: AI 통역 화상 미팅 / 통역 자막과 음성으로 바로 상담
```
Photorealistic editorial photo, 1536x1024 landscape (3:2). Over-the-shoulder view of a Korean businesswoman in a modern Seoul office at dusk, on a video call on a slim laptop; on the screen a buyer abroad is speaking and a soft subtitle band glows at the bottom of the screen (no readable letters). Walnut desk, floor-to-ceiling window with blurred city lights. Cool blue-grey ambient light with warm desk lamp accents, natural colours. Calm, premium, professional B2B mood. Shallow depth of field, 35mm. Keep the lower 40% of the frame simple and fairly dark for white overlay text. No text, no logos, no brand names, no watermarks, no readable screens or signs.
```

#### home-2 · 문구: 조건 맞춤 추천 / 국가·채널·제품이 맞는 상대를 추천
```
Photorealistic studio photo, 1536x1024 landscape (3:2). Neat rows of small unlabeled cosmetic sample vials and jars on a brushed titanium tray; a soft beam of light singles out three of them, suggesting a careful selection. Blue-grey gunmetal background, satin metal reflections, natural product colours (amber, milky white, pale pink). Precise, minimal, premium. Lower 40% calm and darker for white overlay text. No text, no labels, no logos, no watermarks.
```

#### home-3 · 문구: 회사 확인 / 회사 확인을 거친 브랜드와 바이어
```
Photorealistic editorial photo, 1536x1024 landscape (3:2). Close-up of a professional's hands reviewing company documents beside a laptop in a bright, modern office; a fountain pen and a stamped paper folder, all paper blank or blurred so nothing is readable. Cool daylight from a large window, blue-grey and white palette with a touch of warm wood. Trustworthy, calm, precise. Lower 40% simple for white overlay text. No readable text, no logos, no watermarks.
```

#### home-4 · 문구: 회의록 / 합의한 조건을 회의록으로 남깁니다
```
Photorealistic editorial photo, 1536x1024 landscape (3:2). A walnut meeting table just after a meeting, in daylight: an open notebook with neat blurred notes, a fountain pen, two coffee cups, a closed slim laptop, chairs pushed back. Blue-grey walls, soft window light from the side, natural colours. Quiet, organised, accomplished. Lower 40% calm and slightly darker for white overlay text. No readable text, no logos, no watermarks.
```

#### home-5 · 문구: 미팅 이후 / 견적·샘플·주문까지 한곳에서 관리
```
Photorealistic editorial photo, 1536x1024 landscape (3:2). A Korean brand manager and a foreign buyer shaking hands across a meeting table after a meeting, seen side-on from a distance, faces softly out of focus, a few unlabeled cosmetic samples and a laptop on the table. Bright modern office, blue-grey and warm wood, natural colours. Warm, professional, sincere. Lower 40% simple for white overlay text. No readable text, no logos, no watermarks.
```

### 공개 홈 본문

#### home-brands (1:1) · 홈 '브랜드를 위한 서비스' 옆 큰 사진 (글자 없음)
```
Photorealistic editorial photo, 1024x1024 square (1:1). A small Korean cosmetics brand team at a bright studio table reviewing cream and serum texture swatches on glass plates, seen from the side and from behind, hands and swatches in focus, faces not the subject. Clean white and blue-grey interior, soft daylight, natural skin and product colours. Professional, warm, ambitious. No text, no labels, no logos, no watermarks.
```

#### home-buyers · 홈 '바이어를 위한 서비스' 옆 사진 (글자 없음)
```
Photorealistic editorial photo, 1536x1024 landscape (3:2). Interior of an upscale beauty retail store abroad: long shelves of unlabeled skincare products in soft, even lighting, one shopper blurred in the distance. Palette of light stone, brushed steel and blue-grey, natural colours. Elegant, international, premium. No readable text, no labels, no logos, no signage, no watermarks.
```

#### home-meeting · 홈 '비즈니스 미팅' 사진 (왼쪽 아래에 대화 말풍선이 올라감)
```
Photorealistic editorial photo, 1536x1024 landscape (3:2). Two business people in a calm meeting room facing a large screen on the wall that shows a video call with a buyer overseas (screen content soft and unreadable); seen from behind. Modern Seoul office, blue-grey walls, walnut table, window light. Natural colours, quiet confident mood. Keep the lower-left area simple for overlaid chat bubbles. No readable text, no logos, no watermarks.
```

### 로그인

#### login-1 · 문구: 오늘의 일정 / 미팅 일정과 할 일을 홈에서 바로
```
Photorealistic editorial photo, 1536x1024 landscape (3:2). Morning desk by a window: an open laptop, a paper planner with blurred handwriting, a ceramic coffee cup, soft early sunlight. Blue-grey and warm wood palette, natural colours, calm start of a workday. Lower 40% simple and slightly darker for white overlay text. No readable text, no logos, no watermarks.
```

#### login-2 · 문구: AI 통역 화상 미팅 / 통역 자막을 켜고 바로 미팅
```
Photorealistic interior photo, 1536x1024 landscape (3:2). A quiet glass meeting pod in a modern office, ready for a video call: a laptop with its camera light on, wireless earbuds in an open case beside it, a felt acoustic wall in blue-grey, soft warm desk light. No person. Focused, private, ready. Lower 40% simple and slightly darker for white overlay text. No readable text, no logos, no watermarks.
```

#### login-3 · 문구: 회의록 / 미팅이 끝나면 회의록이 정리됩니다
```
Photorealistic editorial photo, 1536x1024 landscape (3:2). End of the day in a high-floor office: a laptop half-closed on a clean desk, a notebook on top, the window behind showing city lights in blue hour. Cool blue-grey tones with warm interior light, natural colours. Calm, accomplished mood. Lower 40% darker and simple for white overlay text. No readable text, no logos, no watermarks.
```

### 가입 첫 화면 — 세계·미래와 TradeBridge 홍보가 섞인 느낌

#### role-1 · 문구: TradeBridge / 비행기 대신 화상 미팅으로 세계와
```
Photorealistic photo, 1536x1024 landscape (3:2). View from an airplane window above a sea of clouds at sunrise, the wing tip catching soft golden light, sky graduating from warm gold to cool blue-grey. Hopeful, expansive, premium. Lower 40% calmer and darker (clouds in shadow) for white overlay text. No text, no airline logos, no watermarks.
```

#### role-2 · 문구: 한국에서 세계로 / 한국 브랜드와 해외 바이어가 만나는 곳
```
Photorealistic photo, 1536x1024 landscape (3:2). Seoul's Han River at blue hour seen from a high viewpoint: illuminated bridges, light trails, the city skyline with mountains behind. Deep blue-grey sky, warm city lights, natural colours. Ambitious, connected, elegant. Lower 40% darker (river surface) for white overlay text. No readable signs, no logos, no watermarks.
```

#### role-3 · 문구: AI 통역 / 언어의 벽 너머 새 거래처를
```
Photorealistic photo, 1536x1024 landscape (3:2). A long, elegant modern bridge stretching across wide calm water at dawn, its far end disappearing into soft mist, steel structure in blue-grey catching the first silver light. A sense of connecting two shores. Open, forward-looking, quiet. Lower 40% darker water for white overlay text. No text, no logos, no watermarks.
```

#### role-4 · 문구: 국경을 넘는 거래 / 첫 미팅부터 견적까지 한 화면에서
```
Photorealistic studio photo, 1536x1024 landscape (3:2). A minimal workstation in a dim gunmetal-grey room: one large monitor glowing softly with an abstract, unreadable dashboard of blocks and lines, a keyboard and a single ceramic cup, everything orderly. Cool blue-grey light with a warm accent. Focused, modern, premium. Lower 40% darker and simple for white overlay text. No readable text, no logos, no watermarks.
```

#### role-5 · 문구: 다음 시장 / 오늘 시작한 대화가 내일의 수출로
```
Photorealistic photo, 1536x1024 landscape (3:2). The bright glass atrium of an international trade and convention centre in the morning: tall steel-and-glass facade, sunlight in long beams, a few business travellers walking, softly blurred. Silver, blue-grey and warm light, natural colours. Global, busy with possibility, premium. Lower 40% simple (polished floor) for white overlay text. No readable signs, no logos, no watermarks.
```

### 수출기업 계정 만들기

#### account-seller-1 · 문구: 수출의 시작 / 우리 브랜드의 다음 무대, 세계 시장
```
Photorealistic editorial photo, 1536x1024 landscape (3:2). A Korean cosmetics brand founder's studio by a large window: unlabeled product prototypes on a shelf, the founder seen from behind looking out over the city at golden hour. Blue-grey interior, warm sunlight, natural colours. Ambitious, hopeful, professional. Lower 40% simple for white overlay text. No text, no labels, no logos, no watermarks.
```

#### account-seller-2 · 문구: 바이어 추천 / 희망 국가의 바이어를 먼저 만나 보세요
```
Photorealistic photo, 1536x1024 landscape (3:2). An international trade fair hall seen from a balcony just before opening: long rows of empty, minimalist white booths, soft overhead light, a few staff far away. Generic, no brand names. Blue-grey and white, natural colours. Anticipation, many buyers to meet. Lower 40% simple for white overlay text. No readable signs, no logos, no watermarks.
```

#### account-seller-3 · 문구: AI 통역 / 서울에서 해외 바이어와 미팅
```
Photorealistic interior photo, 1536x1024 landscape (3:2). An empty, modern Seoul meeting room ready for an overseas video call: a large wall screen glowing softly blue-grey (no content), a long table with two chairs, and N Seoul Tower visible far away through the window. Daylight, blue-grey and walnut, natural colours. Ready, confident. Lower 40% simple for white overlay text. No readable text, no logos, no watermarks.
```

#### account-seller-4 · 문구: 미팅 이후 / 견적·샘플·주문까지 이어서 관리
```
Photorealistic studio photo, 1536x1024 landscape (3:2). An open sample kit on a desk: small unlabeled glass vials and jars set in a grey foam insert, a laptop and a pen beside it, soft window light. Blue-grey and silver palette with natural product colours. Organised, careful, premium. Lower 40% simple for white overlay text. No text, no labels, no logos, no watermarks.
```

### 수출기업 ① 회사 정보 — 세계·미래와 TradeBridge 홍보가 섞인 느낌

#### seller-company-1 · 문구: TradeBridge / 한국 브랜드, 세계 시장으로
```
Photorealistic aerial photo, 1536x1024 landscape (3:2). A huge container ship crossing a deep blue-grey ocean at golden hour, seen from above at an angle, long wake behind it, sunlight glinting on the water. Grand, forward-moving, hopeful. Lower 40% darker water for white overlay text. No text, no logos, no company names, no watermarks.
```

#### seller-company-2 · 문구: 브랜드 소개 / 회사 정보가 바이어에게 보내는 첫인사
```
Photorealistic interior photo, 1536x1024 landscape (3:2). The calm reception area of a small modern cosmetics company: a blank textured wall (no logo), a stone counter with a vase of green branches, soft morning light, blue-grey and warm stone palette. Welcoming, refined, trustworthy. Lower 40% simple for white overlay text. No text, no logos, no watermarks.
```

#### seller-company-3 · 문구: 회사 확인 / 확인된 회사로 신뢰를 먼저
```
Photorealistic photo, 1536x1024 landscape (3:2). Seoul business district glass towers at night seen from street level looking up, steel and glass reflecting blue-grey sky and warm office lights. Solid, credible, modern. Lower 40% darker for white overlay text. No readable signs, no logos, no watermarks.
```

#### seller-company-4 · 문구: AI 통역 / 통역이 붙는 미팅으로 해외 첫 상담을
```
Photorealistic photo, 1536x1024 landscape (3:2). Seoul skyline with layered mountains behind on a clear morning, light haze over the city, seen from a high viewpoint. Blue-grey and silver tones, natural colours. Fresh start, international, calm. Lower 40% darker (city in shadow) for white overlay text. No readable signs, no logos, no watermarks.
```

#### seller-company-5 · 문구: 다음 시장 / 오늘 입력한 정보로 내일의 시장을
```
Photorealistic photo, 1536x1024 landscape (3:2). A sleek high-speed train crossing a long viaduct at dawn, slight motion blur, mountains and mist behind, sky from soft gold to steel blue. Momentum, future, ambition. Lower 40% darker (valley in shadow) for white overlay text. No text, no logos or livery markings, no watermarks.
```

### 수출기업 ② 제품

#### seller-product-1 · 문구: 대표 제품 / 좋은 제품은 분명한 조건에서 돋보입니다
```
Photorealistic macro studio photo, 1536x1024 landscape (3:2). A single drop of clear serum falling from a glass dropper onto a polished stone surface, crisp reflection, soft blue-grey gradient background. Precise, clean, premium. Lower 40% darker and plain for white overlay text. No text, no labels, no logos, no watermarks.
```

#### seller-product-2 · 문구: 제형과 특징 / 제품의 강점을 한눈에 보이게
```
Photorealistic macro photo, 1536x1024 landscape (3:2). A smooth swirl of rich white cream and a ribbon of translucent gel side by side on a brushed metal plate, studio light revealing texture. Natural colours on a blue-grey background. Tactile, refined. Lower 40% darker and plain for white overlay text. No text, no labels, no logos, no watermarks.
```

#### seller-product-3 · 문구: 성분·인증 / 성분과 인증 정보로 신뢰를 더합니다
```
Photorealistic still life, 1536x1024 landscape (3:2). Raw cosmetic ingredients arranged in clean laboratory glassware: centella leaves, green tea leaves, rice grains and a beaker of clear extract, on a white lab bench with soft daylight. Natural greens and whites with blue-grey steel. Scientific, trustworthy, calm. Lower 40% simple for white overlay text. No text, no labels, no logos, no watermarks.
```

#### seller-product-4 · 문구: 단가·최소 수량 / 단가와 최소 수량을 바이어가 바로 비교
```
Photorealistic photo, 1536x1024 landscape (3:2). Long neat rows of identical unlabeled cosmetic jars on a clean production line in a bright Korean factory, shallow depth of field, stainless steel and blue-grey tones. Scale, consistency, quality. Lower 40% simple and slightly darker for white overlay text. No text, no labels, no logos, no watermarks.
```

### 수출기업 ③ 희망 시장

#### seller-market-1 · 문구: 일본 / 희망 국가의 바이어를 먼저 추천
```
Photorealistic photo, 1536x1024 landscape (3:2). Tokyo at blue hour from a high viewpoint: dense city lights, Tokyo Tower in the distance, soft haze. Blue-grey sky, warm lights, natural colours. Vibrant yet calm. Lower 40% darker for white overlay text. No readable signs, no logos, no watermarks.
```

#### seller-market-2 · 문구: 미국 / 판매 채널이 맞는 바이어부터
```
Photorealistic photo, 1536x1024 landscape (3:2). A Los Angeles boulevard lined with tall palm trees at sunset, downtown skyline faint in the distance, warm sky fading into steel blue. Natural colours. Open, optimistic. Lower 40% darker for white overlay text. No readable signs, no logos, no watermarks.
```

#### seller-market-3 · 문구: 중동 / 할랄 등 필요한 인증도 함께 확인
```
Photorealistic photo, 1536x1024 landscape (3:2). Dubai skyline at dusk across calm water, desert haze, towers glowing softly, sky from warm sand to blue-grey. Natural colours. Luxurious, modern, calm. Lower 40% darker water for white overlay text. No readable signs, no logos, no watermarks.
```

#### seller-market-4 · 문구: 유럽 / 추천 이유를 보고 미팅을 요청
```
Photorealistic photo, 1536x1024 landscape (3:2). Paris rooftops in soft morning light: zinc roofs in blue-grey, chimneys, the Eiffel Tower small in the distance, pale sky. Natural colours. Elegant, timeless. Lower 40% simpler and slightly darker for white overlay text. No readable signs, no logos, no watermarks.
```

#### seller-market-5 · 문구: 동남아시아 / 전 세계 195개국에서 희망 시장을 선택
```
Photorealistic photo, 1536x1024 landscape (3:2). Ho Chi Minh City at dusk from a rooftop: river bend, modern towers, streams of motorbike lights below, humid warm air, sky fading to steel blue. Natural colours. Energetic, growing market. Lower 40% darker for white overlay text. No readable signs, no logos, no watermarks.
```

### 바이어 계정 만들기 — 꿈·미래 대신 바이어에게 필요한 것

#### account-buyer-1 · 문구: 조건 검색 / 제품 종류와 단가로 브랜드 찾기
```
Photorealistic overhead photo, 1536x1024 landscape (3:2). A buyer's desk with unlabeled cosmetic samples laid out in a tidy comparison grid (serums, creams, cushions), a notepad with blurred notes and a pen, soft daylight. Light stone surface, blue-grey accents, natural colours. Methodical, professional. Lower 40% simple for white overlay text. No readable text, no labels, no logos, no watermarks.
```

#### account-buyer-2 · 문구: 회사 확인 / 브랜드마다 회사 확인 상태 표시
```
Photorealistic editorial photo, 1536x1024 landscape (3:2). A purchasing manager in an office holds an unlabeled cosmetic jar up to the window light to inspect it, seen from the side, face not the focus; documents and a laptop on the desk below. Blue-grey interior, natural colours. Careful, discerning, trustworthy. Lower 40% simple for white overlay text. No readable text, no labels, no logos, no watermarks.
```

#### account-buyer-3 · 문구: AI 통역 미팅 / 통역 자막으로 바로 상담
2026-12-06 다시 만들기(3차): 1차는 화면 속 얼굴이 또렷했고, 2차(화면 흐리게)는 모자이크처럼 나왔고, 3차(태블릿을 카메라 반대로)는 말하는 사람과 화면 방향이 어긋났다. 화면은 사람을 향하고, 카메라는 사람 뒤 옆에서 비스듬히 봐서 화면이 창빛 반사로 하얗게 보이게 한다.
```
Candid documentary photograph, 1536x1024 landscape (3:2), shot on a full-frame camera with a 35mm lens at f/2.8, natural window light only, slight film grain, true-to-life colours. A buyer sits at a wooden table in a quiet office, seen from behind and slightly to the left, wearing wireless earbuds, gesturing with one hand while talking on a video call. The tablet on its stand faces him directly, as it would in a real call. Because the camera sees the tablet at a steep angle and the bright window behind reflects across the glass, the screen shows only a soft pale reflection: no people, no faces and no letters are visible on it. On the table: a notebook with a pen, a ceramic cup, a glass of water, a few papers. Everyday, unstaged moment with natural imperfections. Neutral white, light grey and charcoal interior, matte surfaces. Lower 40% falls into soft natural shadow (not white, not faded, no fog) for white overlay text. No text, letters, labels, logos or watermarks. No blur effects, no pixelation, no mosaic, no glow, no CGI or 3D-render look, no overly smooth skin, no perfect symmetry.
```
이미 만든 사진을 같은 대화에서 고칠 때:
```
Keep this photo exactly as it is, but turn the tablet so its screen faces the man, as in a real video call. The camera sees the screen at a steep angle, and the window light reflects across it, so the screen looks softly pale: no people, faces or letters visible on it. Do not change the man, the table, the objects or the lighting.
```

### 바이어 ① 회사 정보

#### buyer-company-1 · 문구: 한국 소싱 / 한국 뷰티 소싱을 한곳에서
```
Photorealistic interior photo, 1536x1024 landscape (3:2). A sourcing manager's office with open shelves of unlabeled cosmetic samples sorted by type, a mood board of texture photos, a laptop on a clean desk, soft daylight. Blue-grey and light oak palette, natural colours. Organised, international, professional. Lower 40% simple for white overlay text. No readable text, no labels, no logos, no watermarks.
```

#### buyer-company-2 · 문구: 회사 소개 / 회사 정보를 보고 브랜드가 미팅을 요청합니다
2026-12-06 다시 만들기: 이전 사진은 옆얼굴이 주인공이고 아래쪽이 하얗게 날아갔다. 얼굴 없이 책상 위 손·자료가 주인공, 아래는 어둡게.
```
Photorealistic editorial photo, 1536x1024 landscape (3:2). Top-down angled view of a meeting table during a buying team's discussion: several hands pointing at printed product sheets with blank, unreadable content, a laptop, a few unlabeled cosmetic samples and pens; people's faces are outside the frame. Bright modern office, neutral white, light grey and charcoal tones, natural colours, matte surfaces. Collaborative, decisive. Lower 40% darker, in soft shadow (not white, not faded, no fog), for white overlay text. No readable text, no labels, no logos, no watermarks, no faces.
```

#### buyer-company-3 · 문구: 미팅 요청 / 원하는 요청만 골라서 수락
```
Photorealistic editorial photo, 1536x1024 landscape (3:2). A buyer in a calm airport lounge, seen from the side, checking requests on a phone (screen unreadable), coffee and carry-on bag beside, aircraft blurred outside the big window. Blue-grey and warm leather tones, natural colours. In control, unhurried. Lower 40% simple for white overlay text. No readable text, no logos, no watermarks.
```

#### buyer-company-4 · 문구: 세계 어디서나 / 어느 나라에서든 화상으로 미팅
```
Photorealistic photo, 1536x1024 landscape (3:2). A café terrace table in a European city in the morning: an open laptop, an espresso cup, a small notebook, the street and stone buildings softly blurred behind. Generic city, no famous landmarks. Natural colours with blue-grey stone. Work from anywhere, relaxed, professional. Lower 40% darker, in soft shadow (not white, not faded, no fog), for white overlay text. No readable text, no logos, no watermarks.
```

### 바이어 ② 판매처

#### buyer-channel-1 · 문구: 오프라인 매장 / 매장에 맞는 브랜드를 추천
```
Photorealistic interior photo, 1536x1024 landscape (3:2). A bright, modern beauty store with tidy shelves of unlabeled skincare, a tester counter with small mirrors, soft even lighting, one shopper blurred far away. Light stone, brushed steel, blue-grey accents, natural colours. Inviting, curated. Lower 40% darker, in soft shadow (not white, not faded, no fog), for white overlay text. No readable text, no labels, no logos, no signage, no watermarks.
```

#### buyer-channel-2 · 문구: 온라인 판매 / 온라인 판매처에 공급할 수 있는 브랜드
```
Photorealistic photo, 1536x1024 landscape (3:2). An e-commerce fulfilment station: stacks of plain matte grey parcels and kraft boxes, a packing table with unlabeled cosmetic items and tissue, a laptop showing an order list as unreadable lines. Clean, bright, efficient, blue-grey tones. Lower 40% darker, in soft shadow (not white, not faded, no fog), for white overlay text. No readable text, no labels, no logos, no shipping marks, no watermarks.
```

#### buyer-channel-3 · 문구: 도매·유통 / 유통 규모에 맞는 최소 주문 수량
```
Photorealistic photo, 1536x1024 landscape (3:2). A clean distribution warehouse aisle with tall steel racks of neatly stacked plain cartons on pallets, cool daylight from skylights, a forklift far away. Blue-grey steel, natural colours. Scale, order, reliability. Lower 40% darker, in soft shadow (not white, not faded, no fog), for white overlay text. No text, no labels, no logos, no watermarks.
```

#### buyer-channel-4 · 문구: 살롱·스파 / 전문 채널용 제품도 찾습니다
```
Photorealistic interior photo, 1536x1024 landscape (3:2). A calm professional spa treatment room: folded white towels, unlabeled amber and frosted bottles on a stone shelf, soft diffused light, a touch of greenery. Natural warm stone with blue-grey shadows. Serene, premium. Lower 40% darker, in soft shadow (not white, not faded, no fog), for white overlay text. No text, no labels, no logos, no watermarks.
```

#### buyer-channel-5 · 문구: 편집숍·백화점 / 판매 국가와 채널을 함께 보고 추천
```
Photorealistic interior photo, 1536x1024 landscape (3:2). The cosmetics floor of an elegant department store: polished counters, glass displays with unlabeled products, warm spotlights over cool marble, shoppers blurred. Natural colours with blue-grey and champagne tones. Upscale, international. Lower 40% darker, in soft shadow (not white, not faded, no fog), for white overlay text. No readable text, no labels, no logos, no signage, no watermarks.
```

### 바이어 ③ 찾는 제품

#### buyer-sourcing-1 · 문구: 스킨케어 / 찾는 제품에 맞는 브랜드만 추천
```
Photorealistic macro photo, 1536x1024 landscape (3:2). Skincare gel and essence textures in clear glass petri dishes on a brushed steel lab surface, soft side light showing translucency, a pipette resting beside. Natural colours, blue-grey background. Clean, scientific, refined. Lower 40% darker, in soft shadow (not white, not faded, no fog), for white overlay text. No text, no labels, no logos, no watermarks.
```

#### buyer-sourcing-2 · 문구: 성분·인증 / 필요한 인증이 있는 제품만
```
Photorealistic photo, 1536x1024 landscape (3:2). A cosmetics quality-control lab: gloved hands holding a pipette over sample vials in a rack, blurred lab equipment behind, bright white light with blue-grey steel. Face not shown. Precise, certified, trustworthy. Lower 40% darker, in soft shadow (not white, not faded, no fog), for white overlay text. No readable text, no labels, no logos, no watermarks.
```

#### buyer-sourcing-3 · 문구: 메이크업 / 목록에 없는 제품은 기타로 입력
```
Photorealistic macro still life, 1536x1024 landscape (3:2). Crushed pressed-powder shades, a swatch of lipstick texture and a cushion compact's puff on a matte grey stone surface, colours from nude to rose, soft studio light. Unbranded. Elegant, varied, curated. Lower 40% darker, in soft shadow (not white, not faded, no fog), for white overlay text. No text, no labels, no logos, no watermarks.
```
