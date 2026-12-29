# 주보 그림 스타일

새 주보의 표지와 작은 그림을 누가 어떤 도구로 그려도 같은 모습이 되게 하는 기준입니다. Claude와 Antigravity가 함께 씁니다. 그림 기준을 바꿀 때는 이 폴더를 먼저 고칩니다.

- 눈으로 보기: [preview.html](https://gocaleb.github.io/evergoodch/bulletin-style/preview.html) (표지 본보기, 절기별 색, 작은 그림, 새 표지 확인, 요청문 만들기)
- 8면 전체 모습: [체험용 주보](https://gocaleb.github.io/evergoodch/jubo-demo/)

## 1. 똑같이 나오는 것과 비슷하게 나오는 것

| 그림 | 방법 | 결과 |
|---|---|---|
| 절기별 기본 그림, 8면의 하늘과 나무, 가정의 달 작은 그림, 뒷면 언덕, 색 | `art.js`의 코드를 그대로 씀 | 어디에서나 **똑같음** |
| 표지 본보기 4장 | `covers/`의 SVG 파일을 그대로 씀 | 어디에서나 **똑같음** |
| 매주 말씀에 맞춰 새로 그리는 표지 | `art.js`의 요청문으로 AI가 새로 그림 | 그림체와 색이 **비슷함**. 장면은 매번 다름 |

똑같아야 하는 그림은 다시 그리거나 이미지 생성 도구로 흉내 내지 말고 코드를 가져다 쓰세요.

## 2. 쓰는 방법

설치할 것이 없습니다. Node가 있으면 이 폴더에서 바로 실행합니다.

```bash
node make.js export out              # 코드로 그리는 그림을 모두 SVG 파일로 저장
node make.js prompt example.json top # 그 주 내용으로 새 표지 요청문 만들기
node make.js check 새그림.svg         # 새 표지가 코드 규칙에 맞는지 살피기
```

코드 안에서 쓸 때:

```js
const A = require('./art.js');       // 브라우저에서는 <script src="art.js"> 뒤에 BulletinArt
A.season('2027-05-02');              // 'family' (날짜로 절기를 정함)
A.seasonArt('plain');                // 첫 면 전체 그림. 'band'를 함께 주면 위쪽 가로 그림
A.sky('plain'); A.grow('plain');     // 8면의 하늘, 나무
A.T.plain;                           // 색: g 주색, o 보조색, p 옅은 바탕
A.part.kid(20, 30, 1, { top: '#e8553f', dress: 1, st: 'pig' }); // 작은 그림 조각 (SVG 글)
```

### 새 표지를 그리는 순서

1. `example.json`을 복사해 그 주의 날짜, 설교 제목, 본문을 적고 요청문을 만듭니다. `way`는 그림의 방향(0~7), `mood`는 색의 느낌(0~5)입니다. 샘플 4개를 만들 때는 서로 다른 번호를 씁니다.
2. 요청문 그대로 **SVG 코드**로 그립니다. 먼저 `covers/`의 네 장을 열어 보고 같은 그림체로 맞춥니다.
3. `node make.js check`로 살핍니다.
4. `preview.html`의 "새로 그린 표지 확인하기"에 넣어, 글자를 얹었을 때 잘 보이는지와 본보기 네 장과 어울리는지 봅니다.

이미지 생성 도구로만 그릴 수 있을 때는 `covers/` 그림을 참고 이미지로 함께 넣고 아래 글을 씁니다. SVG보다 차이가 크게 납니다.

```text
Flat paper-cut style vector illustration for a church bulletin cover, portrait A4 (210:297). 3 to 6 layered flat color shapes from back to front, no outlines, no shadows, no texture, no brush strokes, no 3D. Large smooth curves for hills and roads, simple straight shapes for buildings. Distant layers pale, near layers deep. 3 to 5 tones of one color family plus 1 or 2 accent colors and warm cream. One clear focal point of light, road or cross. People tiny, round head and simple body, no faces. Keep the top 12%, the title area (16% to 35% from the top) and the bottom 10% calm and empty for text. No text, no letters, no logo, no photo. Scene: [그 주 말씀의 장면을 여기에]
```

## 3. 그림체

- 색종이를 오린 듯한 **평평한 색면**을 뒤에서 앞으로 3~6겹 쌓습니다. 외곽선을 두르지 않습니다.
- 언덕과 길은 크고 부드러운 곡선, 건물과 계단은 반듯한 단순한 모양입니다.
- 먼 곳은 옅고 가까운 곳은 진합니다. 그림자, 질감, 붓 자국, 입체 효과는 없습니다.
- 그라데이션은 하늘과 불빛 번짐에만 2개까지, 가는 선은 줄기나 별자리 같은 작은 곳에만 씁니다.
- 색은 같은 계열 3~5가지에 강조색 1~2가지와 따뜻한 크림색을 더합니다. 형광색과 순검정은 쓰지 않습니다.
- 빛, 길, 십자가처럼 가장 밝거나 또렷한 곳을 한 군데만 둡니다.
- 표지의 사람은 작게, 둥근 머리와 단순한 몸으로만 그리고 얼굴은 그리지 않습니다. 가정의 달 아이들만 점 눈과 미소가 있으며 `A.part.kid`로 그립니다.

**넣지 않는 것:** 그림 안의 글자와 로고, 교회 사진이나 사진처럼 보이는 그림, 실제 성도처럼 보이는 얼굴, 예수님이나 하나님의 얼굴.

## 4. 표지의 글자 자리

그림은 A4 세로(`viewBox="0 0 210 297"`, 단위 mm)로 그리고, 인쇄할 때 A5로 줄어듭니다. 글자는 그림 위에 따로 얹습니다. 맨 위 0~34와 맨 아래 268~297은 언제나 비웁니다.

| 이름 | 제목 자리 (세로) | 중심 그림 (세로) | 첫 면 위쪽에 잘라 쓰는 부분 |
|---|---|---|---|
| `top` | 46~104, 왼쪽 맞춤 | 110~265 | 177~239 |
| `low` | 186~248, 왼쪽 맞춤 | 38~180 | 82~144 |
| `mid` | 78~140, 가운데 맞춤 | 145~265 | 167~229 |

글자와 바탕의 명암 차이는 4.5 이상이어야 합니다. 안쪽 면 색은 표지의 주색을 진하게 맞춰 씁니다(`A.deep`).

## 5. 절기별 분위기

2~7면의 글자 크기, 위치, 순서는 바꾸지 않습니다. 색, 제목 옆 작은 그림, 가장자리 무늬, 8면의 하늘과 나무 그림만 살짝 바뀝니다. 절기는 날짜로 정해지고 입력하는 분이 바꿀 수 있습니다.

| 절기 (코드) | 때 | 그림 | 주색 / 보조색 / 옅은 바탕 |
|---|---|---|---|
| 가정의 달 (`family`) | 5월 | 언덕에서 연 날리는 아이들, 카네이션, 손잡은 가족 | `#a8323e` / `#c25a00` / `#fff1dc` |
| 평상시 (`plain`) | 그 밖의 주일 | 겹겹의 초록 언덕, 길, 십자가 | `#234438` / `#8c5f2f` / `#eef1ec` |
| 신년감사주일 (`newyear`) | 1월 1~7일 | 산 위로 떠오르는 해, 새 길 | `#1f3d5c` / `#b23f26` / `#eaf0f5` |
| 고난주간 (`passion`) | 부활주일 앞 한 주 | 어두운 언덕의 십자가 셋, 붉은 길 | `#4a2f5a` / `#96353a` / `#f1ecf3` |
| 부활주일 (`easter`) | 부활주일 | 열린 무덤에서 나오는 빛, 백합 | `#2b6241` / `#a35f00` / `#edf4ea` |
| 맥추감사주일 (`barley`) | 7월 1~7일 | 익은 보리밭 | `#3d5a26` / `#97640a` / `#f0f3e6` |
| 추수감사주일 (`harvest`) | 11월 15~21일 | 감나무 가지와 가을 들 | `#6f3015` / `#a94f12` / `#f8eee4` |
| 대림절 (`advent`) | 성탄절 앞 네 주일 | 하나씩 켜지는 촛불 넷 | `#2a3a78` / `#8a5a00` / `#eceef7` |
| 성탄절 (`xmas`) | 12월 19~25일 | 큰 별과 마구간 | `#8a1f2d` / `#2b6549` / `#f7edee` |

가정의 달은 사용자가 예시를 보고 있는 중이고, 나머지 절기의 색과 그림은 제안입니다. 새 절기를 더할 때는 `art.js`의 `T`에 같은 모양으로 넣습니다.

## 6. 지킬 것

- 이 저장소는 전체 공개입니다. 성도와 선교사 성함, 실제 주보 내용이 든 요청문이나 결과물은 올리지 마세요. `example.json`은 예시로 둡니다.
- 매주 만드는 표지는 이 폴더에 쌓지 않습니다. `covers/`는 그림체의 본보기만 둡니다.
- `art.js`의 그림을 고치면 `jubo-demo/index.html`에도 같은 그림이 들어 있으니 함께 맞춥니다. `node --test scripts/test_bulletin_style.mjs`가 차이를 알려 줍니다.
