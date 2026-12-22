# 조각 아이콘과 공유 이미지 적용 지침

작업 경로는 `C:\Users\yangd\projects\jogak`입니다. 아래 파일을 이 작업 폴더에서 가져와 사용하세요.

| 용도 | 파일 | 크기 |
| --- | --- | --- |
| 브라우저 파비콘과 앱 안의 조각 로고 | `public/jogak-icon.png` | 512×512, 투명 배경에 남색 J가 있는 금색 조각 |
| iOS 홈 화면 | `public/apple-touch-icon.png` | 180×180, 남색 배경 |
| 카카오톡과 링크 공유 카드 | `public/og-jogak.png` | 1200×630, 하늘색 게임 창과 Mona12 문구 |

## 앱 화면의 로고 교체

1. `src/components/PixelArt.tsx`의 공용 `PixelLogo`에서 이미지 주소를 `/favicon.svg`에서 `/jogak-icon.png`로 바꾸세요. 기존 `className`과 빈 `alt`를 유지하고, 픽셀 경계가 흐려지면 `image-rendering: pixelated`를 공용 이미지에 적용하세요.
2. `src/App.tsx`의 창 제목 표시줄과 최소화 후 `조각 열기`, `src/components/AuthGate.tsx`의 로그인·로딩 화면에서 새 로고가 표시되는지 확인하세요. 로비, 게임 목록, 종목별 방 목록, 대기실, 플레이, 관전, 랭킹은 공용 제목 표시줄을 사용합니다.
3. `rg -n "favicon\.svg|PixelLogo|jogak-icon" src index.html`로 이전 로고를 직접 참조하는 화면이 남아 있는지 확인하세요. 종목별 아이콘, 아바타, 게임 말은 각 기능의 그래픽으로 유지하세요.

## 탭 제목과 공유 카드

브라우저 탭 제목은 `src/App.tsx`에서 설정합니다. 시작·로그인·최소화 화면은 `조각`을 표시합니다. 로그인 후에는 `로비 · 조각`, `게임 목록 · 조각`, `원카드 방 목록 · 조각`, `원카드 대기실 · 조각`, `원카드 · 조각`, `원카드 관전 · 조각`, `랭킹 · 조각`처럼 화면에 따라 바뀝니다. 게임 이름은 기존 종목 메타데이터를 사용합니다.

`index.html`에는 파비콘, `apple-touch-icon`, `og:image`, `twitter:image`가 연결돼 있습니다. 공유 제목은 **조각 · 멀티 플레이 게임 라운지**, 설명은 **재밌는 보드게임을 한곳에서 즐기는 멀티 플레이 게임 라운지**입니다. 홈과 방 초대 링크는 공통 공유 카드를 사용합니다.

## 배포 전후 확인

- 작업 트리에 커밋 전 변경 사항이 있으므로 `git status --short`로 세 PNG와 관련 코드가 배포 대상에 포함되는지 확인하세요. 같은 폴더에서 작업하면 위 파일을 바로 읽을 수 있습니다.
- `npm run build`를 실행하고 `dist`에 세 PNG와 메타태그가 포함됐는지 확인하세요.
- Firebase Hosting 배포 후 `https://jogak.web.app/og-jogak.png`가 로그인 없이 PNG로 열리는지 확인하세요. 홈 링크와 방 초대 링크를 카카오톡에 공유해 제목·설명·이미지를 확인하고, 이전 카드가 보이면 [카카오톡 URL 메타정보 관리](https://developers.kakao.com/docs/ko/tool/common)에서 해당 URL 캐시를 초기화하세요.
