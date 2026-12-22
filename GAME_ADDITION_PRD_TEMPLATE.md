# 조각(JOGAK) 신규 게임 추가 틀 PRD

이 문서는 Y2K 픽셀 보드게임 라운지 **조각(JOGAK)**에 새로운 게임을 추가할 때, 사이트의 **비주얼 테마·디자인 시스템·멀티플레이 아키텍처·보안 규칙**에 완벽히 맞는 게임별 **PJD(제품/게임 기획 명세서)**를 일관되게 생성하기 위한 기준 템플릿입니다.

---

## 0. 사용 방법 (AI 프롬프트 안내)

아래 문구와 함께 **이 문서(`GAME_ADDITION_PRD_TEMPLATE.md`)** 및 **새 게임 아이디어 메모**를 첨부하면, 조각에 바로 구현 가능한 수준의 신규 게임 PJD가 생성됩니다.

```text
첨부한 `GAME_ADDITION_PRD_TEMPLATE.md`의 디자인 시스템(Y2K 픽셀 테마, 컬러 팔레트, Mona12 타이포, 180×104 대표 이미지 규격)과
시스템 구조(동기화 패턴 A/B, 멀티플레이 계약, Firestore 보안 규칙, 파일별 수정 포인트)를 기준으로
아래 아이디어를 조각(JOGAK)에 추가하기 위한 상세 PJD를 작성해 줘.

- 반드시 문서의 `5. 신규 게임 PJD 출력 템플릿` 목차를 그대로 채워 줘.
- 게임의 핵심 행동과 분위기를 반영한 매트를 설계해 줘. 매트 색, 실제 상태에 연결할 짧은 연출, 좁은 화면에서 가독성을 확인할 방법을 적어 줘.
- 공개 정보만 있는 게임인지, 비공개 손패가 필요한 게임인지 판별해 동기화 패턴 A/B 중 하나를 선택하고 이유를 적어 줘.
- 족보·용어는 누구나 아는 표준 용어(싱글, 페어, 트리플, 포카드, 풀하우스, 스트레이트 등)를 사용해 줘.
- 구현 전 확인이 필요한 모호한 규칙이나 예외 케이스는 `미결 질문` 항목에 모아 줘.

[새 게임 아이디어]
여기에 게임 이름, 장르, 인원, 대략의 규칙을 적어 주세요.
```

---

## 1. 조각(JOGAK) 브랜드 & Y2K 픽셀 디자인 시스템

### 1-1. 전체 분위기 & 원칙
- **컨셉**: 2000년대 초반 감성의 Windows/데스크톱 OS를 닮은 **맑고 단정한 Y2K 픽셀 보드게임 라운지**
- **UI 청결 원칙**: 텔레메트리·시스템 로그·불필요한 상태 배지 노출 금지. 게임 플레이와 직결되는 정보(차례, 남은 장수/점수, 타이머/결과, 규칙/족보 보기)만 간결하게 배치.
- **표준 용어 원칙**: 보드·카드 게임의 보편적 용어를 임의로 풀어서 바꾸지 않는다.
  - 유지할 용어 예: `싱글`, `페어`, `트리플`, `포카드`, `풀하우스`, `스트레이트`, `스트레이트 플러시`, `연페어`, `폭탄`, `로켓 폭탄`, `조커`
  - 보조 치환 예: `소조커 → 흑백 조커`, `대조커 → 색깔 조커`, `패스 → 입찰 안 함 / 넘기기`
- **외부 AI 기능 금지**: 사용자가 명시적으로 요청하지 않는 한 챗봇, "AI에게 물어보기" 등 LLM 기능을 게임에 추가하지 않는다.

### 1-2. 타이포그래피 (`index.html`, `src/index.css`)
- **폰트 스택**: `Mona12 Text KR`, `Mona12 Color Emoji`, `Mona12`
  - CDN: `https://cdn.jsdelivr.net/gh/MonadABXY/mona-font/web/mona.css`
- **고정 픽셀 스케일** (임의 px/rem 남발 금지, 선명한 픽셀 유지):
  - `xs / sm / base`: **12px** (line-height `18px`)
  - `lg / xl / 2xl`: **24px** (line-height `30px`)
  - `3xl / 4xl`: **36px** (line-height `44px`)
  - `5xl`: **48px** (line-height `56px`)
- **렌더링 속성**: `font-synthesis: none`, `font-feature-settings: "locl" 1`, `image-rendering: pixelated`

### 1-3. 핵심 컬러 팔레트 (`:root` CSS 변수)

| 역할 | 변수명 | 값 | 용도 |
| --- | --- | --- | --- |
| 기본 잉크 | `--px-ink` | `#1e3f61` | 본문·제목 기본 텍스트 |
| 보조 잉크 | `--px-ink-muted` | `#4b6e91` | 설명·보조 레이블 |
| 메인 테두리 | `--px-border` | `#335a82` | 윈도우/패널 외곽선 |
| 보조 테두리 | `--px-border-soft` | `#6c96be` | 내부 구분선·보조 테두리 |
| 기본 표면 | `--px-surface` | `#f4faff` | 패널·모달 배경 |
| 보조 표면 | `--px-surface-alt` | `#e4f2fe` | 교차 행·카드 내부 영역 |
| 베벨 하이라이트 | `--px-bevel-light` | `#ffffff` | 입체 테두리 상/좌 |
| 베벨 섀도 | `--px-bevel-dark` | `#9bc2e6` | 입체 테두리 하/우 |
| 타이틀바 그라데이션 | `--px-title-a / b / c` | `#8fc3f2` → `#b9ddfc` → `#96c7f3` | OS 창 상단 바 |
| 포인트 액센트 | `--px-accent` | `#2f73b5` | 주요 버튼·선택 강조 |
| 액센트 진하게 | `--px-accent-dark` | `#1d4c7a` | 버튼 눌림/진한 외곽 |
| 액센트 연하게 | `--px-accent-light` | `#64a5e2` | 호버·하이라이트 |
| 골드 강조 (버튼) | `.px-btn-gold` | `#fbbf24` (잉크 `#7a4b00`) | 승리·특수 선언·핵심 액션 |
| 위험 강조 (버튼) | `.px-btn-danger` | `#d94848` (잉크 `#7f1d1d`) | 기권·취소·공격 경고 |

### 1-4. 바탕화면 테마와 게임별 매트
`DesktopTheme`의 `sky`, `teal`, `lavender`는 바탕화면 설정이다. 게임 화면은 공통 픽셀 창과 조작부를 사용하고, 플레이 영역에는 게임의 장르와 핵심 행동을 드러내는 전용 매트를 둔다. `src/index.css`의 `.game-mat[data-game-mat="게임 키"]`에 바탕색·음영·가장자리 색을 등록한다.

| 종목 | 매트 | 상태 연출 |
| --- | --- | --- |
| 대부호 | 남색 응접실 `#263b61` | 혁명 시 상태 표시의 왕관 회전 |
| 블라인드 옥션 | 보라색 경매대 `#46395a` | 호가에 가격표 표시, 감정 공개 시 봉인 열기 |
| 에그 붐 | 청록색 팀전 테이블 `#285969` | 좌석의 팀 표식, 폭탄 때 카드 뒤의 껍질 효과 |
| 원카드 | 초록색 카드 매트 `#24635c` | 한 장 남은 좌석에 `1!` 표시 |
| 윷놀이 | 솔빛 매트와 나무 말판 | 말판의 잡기·업기 연출 |
| 지주 잡기 | 올리브색 매트 `#4c5944` | 좌석의 역할 표식 |
| 요트 | 하늘색 주사위 매트 `#3d6d9a` | 요트 점수 기록 시 주사위 뒤에 별빛 |

- 매트의 여백은 비워 두고, 표식과 효과는 팀·역할·결과처럼 플레이에 필요한 상태를 표시할 때 사용한다.
- 매트와 트레이는 실선과 색면으로 구분한다. 좁은 화면에서 긴 문구는 공백을 기준으로 줄을 바꾼다.
- 의미가 텍스트로도 전달되는 시각 효과에는 `aria-hidden`과 `pointer-events: none`을 적용한다. 효과는 공개 경기 상태에 연결하고, 모션 줄이기 설정에서는 애니메이션을 끈다.
- 넓은 화면과 좁은 화면에서 상태 효과가 재생돼도 게임 배치와 조작 영역이 유지되는지 확인한다.

### 1-5. 재사용 Y2K 픽셀 UI 클래스 (`src/index.css`)
창과 조작부는 기존 클래스를 조합한다. 게임별 매트 색과 상태 효과는 공통 창 스타일과 분리한다.
- **창/패널**: `.px-window`, `.px-subwindow`, `.px-panel`, `.px-panel-soft`, `.px-inset`
- **상단바/타이틀**: `.px-titlebar`, `.px-sub-titlebar`, `.px-title-outline`, `.px-heading-outline`, `.px-win-ctrl`
- **탭/입력**: `.px-tab`, `.px-tab-active`, `.px-input`, `.px-select`, `.px-scroll`, `.px-overflow-text`
- **버튼**: `.px-btn` (기본), `.px-btn-primary` (주요 액션), `.px-btn-gold` (특수/선언), `.px-btn-danger` (위험/기권)

### 1-6. 게임 대표 이미지(배너) 규격 (`src/components/PixelArt.tsx`)
- **포맷**: 인라인 SVG, `viewBox="0 0 180 104"`, `shapeRendering="crispEdges"`
- **배경 통일**: 하늘색 도트/픽셀 계조 (`#A6D1F6`, `#94C5F1`, `#77A9D7`, `#46729D`)
- **외곽선**: 진한 청회색 (`#23476C`, `#294D73`)
- **구도 원칙**:
  - 중앙 핵심 심볼/오브젝트 영역: `y ≈ 16..76` (게임을 한눈에 연상시키는 심플한 도트 아이콘 조합)
  - 하단 선반/인원 실루엣 영역: `y ≈ 78..104` (기존 게임들과 동일한 수평 안정감 유지)
  - 과도한 디테일이나 복잡한 그라데이션 지양, 원거리(모바일 로비 카드)에서도 실루엣이 즉시 구분되어야 함.
- 함께 등록할 것: `GameBanner` 분기 + `GameIcon` 소형 픽셀 아이콘.

### 1-7. 아바타 & 프로필 규격
- **6종 캐릭터 (`AvatarId`)**: `cat`, `dog`, `rabbit`, `bear`, `penguin`, `fox`
- **계절 꾸미기 (`avatarStyle`)**: `spring` / `summer` / `autumn` / `winter` × `background` / `outfit` / `hat` / `prop` / `effect`
- **표시 규격**: 게임 내 플레이어 카드에는 **항상 1:1 정사각형(`90×90` 비율)** 으로 크롭된 `<AvatarScene mode="portrait" />`를 사용해 전신 꾸미기가 카드 밖으로 넘치거나 얼굴 하단이 잘리지 않게 한다.

### 1-8. 모션, 접근성, 사운드
- **모션 원칙**: `transform` / `opacity` 기반 compositor-only 애니메이션 사용. `@media (prefers-reduced-motion: reduce)`에서 모든 애니메이션 자동 비활성화.
  - 참고 키프레임: `card-table-drop`, `dice-spin-*`, `dice-toss-*`, `yut-toss`, `board-shake`, `callout-pop`, `px-scroll-label`
- **사운드 키 (`src/utils/sound.ts` — `SoundEffect`)**:
  - `click`, `cardSelect`, `cardPlay`, `pass`, `clear`, `bomb`, `revolution`, `diceRoll`, `diceLock`, `yutThrow`, `score`, `yacht`, `win`, `lose`, `chat`, `join`, `myTurn`
  - 신규 사운드가 꼭 필요할 때만 `SoundEffect` 유니온과 `RetroSoundEngine`에 합성음 메서드를 추가한다.
- **내 차례 알림**: `src/hooks/useTurnAlert.ts` 연동.

---

## 2. 사이트 시스템 구조 & 아키텍처

### 2-1. 기술 스택
- **Frontend**: React 19 + Vite + TypeScript + Tailwind CSS v4 (`@import "tailwindcss";`)
- **Backend / Persistence**: Firebase Auth (Google 로그인) + Cloud Firestore (`ai-studio-jogak-e8cfee60-f8a0-43ae-87d8-fffc8c07ca3b`)
- **테스트**: 순수 게임 엔진 단위 테스트 (`*.test.ts`, `npx tsx`), 보안 규칙 테스트 (`firestore.rules.test.ts` — 로컬 샌드박스에는 Java가 없어 에뮬레이터 실행 불가할 수 있음)

### 2-2. 기존 탑재 게임 현황 (`GameType`)

| 게임 키 | 표시 이름 | 장르 | 인원 | 동기화 패턴 | 비고 |
| --- | --- | --- | --- | --- | --- |
| `daifugo` | 대부호 | 계급 카드 털기 | 3~6인 | 패턴 A (공개 상태) | 목표 점수 도달제 |
| `doudizhu` | 지주 잡기 | 1:2 카드 대결 | 3인 고정 | 패턴 A (공개 상태) | 3/6/9/12판 선택 |
| `yacht` | 요트 | 주사위 조합 | 1~6인 | 패턴 A (공개 상태) | 12라운드, 1인 솔로 지원 |
| `onecard` | 원카드 | 클래식 카드 털기 | 2~6인 | 패턴 A (공개 상태) | 16장 파산, 특수카드 |
| `yut` | 윷놀이 | 말판 경주 | 2~4인 / 2:2 팀전 | 패턴 A (공개 상태) | `yutTeam` 옵션, 전용 검증 서비스 |
| `eggboom` | 에그 붐 | 2:2 카드 대결 | 4인 고정 | 패턴 B (비공개 손패) | 호스트 권위 트랜잭션 |

### 2-3. 동기화 패턴 2종 선택 기준

신규 게임 기획 시 **반드시 둘 중 하나를 선택**해 PJD에 명시한다.

#### 패턴 A: 공개 상태 단일 문서형 (`matches/{matchId}.gameState`)
- **적합한 게임**: 주사위/말판 게임, 또는 클라이언트 간 손패 보안을 엄격히 분리하지 않아도 되는 기존형 카드 게임
- **방식**:
  - `matches/{matchId}` 단일 문서의 `gameState` 필드에 전체 상태를 직렬화(`revision`으로 동시성 제어).
  - 상태 업데이트는 `saveMatchState` (또는 `yutService.ts`처럼 규칙 검증이 포함된 전용 서비스) 사용.
- **장점**: 구현·디버깅이 단순하고 읽기/쓰기 비용이 적음.

#### 패턴 B: 비공개 손패 / 호스트 권위형 (`eggboom` 레퍼런스)
- **적합한 게임**: **상대 손패가 절대 노출되면 안 되는** 전략·팀전·심리전 카드/보드 게임
- **방식**:
  - `matches/{matchId}.gameState`: 모든 참가자/관전자에게 공개 가능한 요약 정보(공개 족보, 남은 장수, 차례, 단계, 점수, `revision`)만 저장.
  - `matches/{matchId}/<game>Hands/{seatId}`: 각 플레이어의 비공개 손패·교환 제안 등 본인(및 호스트)만 접근 가능한 문서. 허용 키를 정확히 고정(예: `eggHands`의 4개 키 `cards`, `offer`, `revision`, `round`).
  - `matches/{matchId}/<game>Requests/{seatId}`: 비호스트 플레이어가 자신의 액션을 요청하는 큐 문서.
  - 호스트 훅(`src/hooks/use<Game>Host.ts`)이 요청과 봇 차례를 감지해 Firestore `runTransaction`으로 원자적으로 판정·저장.
- **필수 안정성 규칙 (실전 교훈 반영)**:
  1. 호스트 훅 `useEffect` 의존성 배열에 `match` 객체 전체 대신 **원시값(primitive) 필드**만 넣는다 (`matchId`, `ownerId`, `controllerId`, `revision`, `phase`, `turnIndex`, `turnSeatId`, `turnSeatIsBot`, `botSpeed` 등).
  2. `inFlightKeyRef`로 `${matchId}:${revision}:${step}` 중복 실행을 차단한다.
  3. 일시적 오류(`unavailable`, `deadline-exceeded`, `aborted`) 재시도는 최대 3회로 제한한다.
  4. 오류 콜백에 단계명(`step`)을 전달해 `[step:code] message` 형태로 진단 가능하게 로깅한다.

### 2-4. 조각 공통 멀티플레이 계약
모든 신규 게임은 별도 설계 없이도 아래 공통 시스템을 자동으로 계승한다.
1. **대기실 (`rooms/{roomId}`)**: 공개/비공개(비밀번호 해시), 방 코드, 인원 설정, 준비 완료, 방장 위임, 관전자(`allowSpectators`, `spectators`, `spectatorIds`).
2. **봇과 바로 시작**: 빈 자리를 봇으로 채워 즉시 경기 생성 가능.
3. **봇 속도 (`botSpeed`)**: 방장 전용 설정 — `fast: 800ms`, `normal: 1200ms`, `slow: 1600ms` (`BOT_DELAY_MS`).
4. **멀티탭 중복 조작 잠금**: `controllerId` + `activeMatchId`로 한 유저가 여러 탭에서 동시에 경기를 조작하지 못하게 차단.
5. **관전 모드**: 관전자 화면에서 조작 버튼 비활성화 및 비공개 정보(패턴 B) 숨김 처리.
6. **기권 & 합의 취소**: 경기 중 기권 가능, 상호 합의 취소 요청 기능(주 2회 쿼터 제한).
7. **전적 & 보상**:
   - 경기 종료 시 `history/{matchId}` 기록 및 `users`의 `stats.<game>` 갱신.
   - **멀티플레이 비기권 승리 시** `+10` 아바타 포인트 지급 (`avatarPointsMatchWinner` 보안 규칙 검증 필수).
8. **채팅 필터**: `src/utils/chatFilter.ts` 공통 한국어 비속어/금칙어 필터 적용.
9. **방 자동 정리**: 빈 방/만료 대기실 자동 정리 스크립트 및 규칙 유지.

### 2-5. Firestore 보안 규칙 체크리스트 (`firestore.rules`)
신규 게임을 추가할 때 반드시 함께 갱신하고 배포해야 하는 함수들:
- `isValidGame(game)`: 신규 게임 키 문자열 허용
- `isValidStats(stats)`: 신규 게임 `stats.<game>` 필드 타입·범위 검증 (옵셔널로 시작해 기존 유저 문서 호환성 유지)
- `isValidNewMatch(match)`: 초기 `gameState` 스키마·좌석·리비전·필수 키 검증
- `isValidMatchUpdate(old, new)`: `revision` 증가, 허용 전이, 비정상 값 조작 방지
- `isValidRoomCreate` / `isValidRoomLinkDocs`: `minPlayers`~`maxPlayers`, 방 옵션 필드(예: `yutTeam` 같은 전용 옵션) 허용
- `avatarPointsMatchWinner`: 신규 게임 승리 조건과 `+10` 포인트 검증 연동
- (패턴 B일 경우) `matches/{matchId}/<game>Hands/{id}` 및 `<game>Requests/{id}` 읽기/쓰기 권한과 정확히 일치하는 허용 키 목록
- 변경 후 **반드시 ESLint 검증 및 `DeployRules` 배포** (배포 누락 시 `Missing or insufficient permissions` 발생).

---

## 3. 코드 통합 체크리스트 (파일별 수정 포인트)

| 순서 | 파일 경로 | 수정 내용 |
| --- | --- | --- |
| 1 | `src/engines/<game>.ts` | 순수·결정론적 게임 규칙 엔진, 상태 타입, 초기 상태 생성기, 합법 수 판정, 족보 평가기, 봇 AI |
| 2 | `src/engines/<game>.test.ts` | 규칙·예외·상성·승패·리비전 시뮬레이션 단위 테스트 (패턴 B는 보안 규칙 제약 시뮬레이션 포함) |
| 3 | `src/types/game.ts` | `GameType`, `PlayerStats`, `GAME_META` (표준 용어 기반 이름·장르·인원·한 줄 설명·규칙 배열) |
| 4 | `src/types/match.ts` | `SerializedGameState`, `createInitialGameState`, `describeMatchProgress`, `computeParticipantOutcome` |
| 5 | `src/services/matchService.ts` | `sanitizeStats`에 신규 게임 통계 기본값/정제 로직 추가 |
| 6 | `src/services/<game>Service.ts` *(선택)* | 전용 검증 업데이트가 필요하거나 패턴 B(`Hands`/`Requests`)를 쓸 때 생성 |
| 7 | `src/hooks/use<Game>Host.ts` *(패턴 B)* | 호스트 권위 트랜잭션 처리 훅 (원시값 deps, `inFlightKeyRef`, 재시도 상한 3회) |
| 8 | `src/components/games/<Game>Game.tsx` | 게임 테이블 UI (`.game-mat[data-game-mat]`, `.px-btn*`, `<AvatarScene mode="portrait" />`, `<OverflowText>`, `useTurnAlert`, `sound.play`, 간결한 `족보 보기` 패널) |
| 9 | `src/components/PixelArt.tsx` | `180×104` crispEdges 하늘색 배경 `<Game>Banner` SVG 및 `GameBanner` / `GameIcon` 등록 |
| 10 | `src/components/HandRankingsPanel.tsx` | 카드/족보가 있는 게임이면 표준 용어·예시 중심으로 족보 안내 추가 |
| 11 | `src/components/LeaderboardView.tsx` | 리더보드 탭 및 정렬 기준 추가 |
| 12 | `src/components/LobbyView.tsx` | 방 생성 옵션(예: 라운드 수, 팀전 토글)이 있을 경우 UI 추가 |
| 13 | `src/components/Modals.tsx` | 전적 통계 카드, 결과 요약 모달, 프로필 통계 항목 연동 |
| 14 | `src/App.tsx` | `renderedPersistedMatch.game === '<game>'` 분기, 관전, 재경기, 봇 속도, 종료 핸들러, (패턴 B) 호스트 훅 연결 |
| 15 | `firestore.rules` & `firestore.rules.test.ts` & `firebase-blueprint.json` | 보안 규칙 업데이트, 테스트 케이스 작성, 스키마 블루프린트 반영 후 배포 |

---

## 4. 신규 게임 PJD 생성 시 필수 품질 기준
- **한눈에 이해되는 규칙**: `GAME_META.rules`는 4~6줄 이내로 압축하고, 세부 족보/상성은 게임 내 `족보 보기` 패널에 표준 용어+예시로 분리한다.
- **실행 가능한 상태 스키마**: 모든 상태 필드의 타입, 초기값, 허용 범위, `phase` 전이 조건을 빠짐없이 적는다.
- **모바일·데스크톱 대응**: 작은 화면에서 카드/손패/버튼이 겹치거나 잘리지 않도록 스크롤·줄바꿈·최소 터치 크기를 명시한다.
- **예외·엣지 케이스 선제 정의**: 무승부, 동점 타이브레이커, 기권/중도 이탈, 시간/차례 스킵, 관전자 노출 범위, 1인 플레이 가능 여부(가능 시 보상 제외 여부).

---

## 5. 신규 게임 PJD 출력 템플릿

> 아래 구조 그대로 채워서 최종 PJD 문서를 생성합니다.

### 5-1. 개요 & 메타 정보
- **게임명 (한글 / 영문 키)**: 예) `원카드` / `onecard`
- **장르**:
- **인원 구성**: 최소 ~ 최대 인원 / 기본 인원 / 팀전 여부 (`개인전` / `2:2 고정` / `옵션 선택`)
- **솔로(1인) 모드**: 가능 / 불가 (가능 시 리더보드·아바타 포인트 보상 정책 명시)
- **한 줄 설명 (`shortDesc`)**:
- **방 생성 추가 옵션** *(없으면 "없음")*: 예) 판 수(3/6/9/12), 팀전 토글 등
- **동기화 패턴 선택**: `패턴 A (공개 상태 단일 문서)` / `패턴 B (비공개 손패 · 호스트 권위)`
  - 선택 이유:

### 5-2. 핵심 규칙 & 게임 진행
- **초기 세팅**: 사용 도구(카드 덱 수/조커 여부/주사위/말판 등), 초기 지급량, 선 플레이어 결정 방식
- **턴 흐름 (`phase` 단계 정의)**: 예) `dealing` → `bidding` → `playing` → `roundEnd` → `finished`
- **가능한 액션 목록**: 각 액션의 발동 조건 및 상태 변화
- **족보 / 상성 / 점수 테이블** *(표준 용어 + 구체 예시 필수)*:

| 명칭(표준 용어) | 구성 조건 | 예시 | 비고 / 우선순위 |
| --- | --- | --- | --- |
| | | | |

- **종료 조건 & 승패 판정**:
  - 라운드 종료:
  - 전체 경기 종료:
  - 동점(타이브레이커) 규칙:
- **예외 케이스**: 파산/특수룰/연속 턴/강제 패스/덱 소진(재셔플) 등
- **`GAME_META.rules` 초안** (4~6줄):

### 5-3. 데이터 구조 & 동기화 설계
- **공개 상태 스키마 (`matches/{matchId}.gameState`)**:
  - 필드명, 타입, 초기값, 불변/가변 범위
- **비공개 서브컬렉션 스키마** *(패턴 B 선택 시만 작성)*:
  - `matches/{matchId}/<game>Hands/{seatId}` 허용 키 및 타입:
  - `matches/{matchId}/<game>Requests/{seatId}` 허용 키 및 타입:
- **`describeMatchProgress` 표시 문구**: 예) `2라운드 · 홍길동 차례`
- **리비전 & 트랜잭션 전략**:

### 5-4. 봇 AI 정책
- **기본 행동 우선순위**: (승리 확정 수 → 방어/견제 → 저가치 패 정리 등)
- **팀전/협력 로직** *(해당 시)*:
- **반응 속도**: `BOT_DELAY_MS` (`fast 800ms` / `normal 1200ms` / `slow 1600ms`) 연동
- **비합법 수 방지 보장 방식**:

### 5-5. UI 레이아웃 & Y2K 픽셀 디자인
- **게임별 매트**: 테마와 핵심 행동의 연결, 바탕색·음영과 상태 효과가 표시될 위치를 정한다.
- **오브젝트 배치도**: 중앙의 카드·말·주사위와 점수표의 읽기 영역, 좌석과 조작부 위치를 표시한다.
- **플레이어 카드**: 1:1 정사각형 `<AvatarScene mode="portrait" />` + 닉네임 + 핵심 상태(남은 장수/점수/역할/팀 배지)
- **주요 버튼 매핑**:
  - `.px-btn-primary`:
  - `.px-btn-gold`:
  - `.px-btn-danger`:
  - `.px-btn`:
- **`족보 보기` / 규칙 도움말 패널 구성**:
- **모바일(좁은 뷰포트) 대응**:
- **관전자 뷰 차이점**:

### 5-6. 대표 이미지 & 사운드/모션 매핑
- **대표 이미지 기획 (`180×104` 인라인 SVG, `crispEdges`)**:
  - 배경: 통일 하늘색 도트 계조 (`#A6D1F6`, `#94C5F1`, `#77A9D7`, `#46729D`)
  - 중앙 심볼 (`y ≈ 16..76`):
  - 하단 실루엣 (`y ≈ 78..104`):
  - 소형 아이콘 (`GameIcon`):
- **사운드 매핑 (`SoundEffect`)**:

| 이벤트 | 사용 사운드 키 (또는 신규 추가 여부) |
| --- | --- |
| 내 차례 도래 | `myTurn` |
| 기본 액션 / 선택 | |
| 특수 이벤트 / 역전 | |
| 승리 / 패배 | `win` / `lose` |

- **모션 & 강조 연출** (`prefers-reduced-motion: reduce` 준수):
  - 연출을 시작하는 공개 게임 이벤트, 종료 시점, 좁은 화면에서 겹침을 확인할 위치를 적는다.

### 5-7. 통계, 리더보드 & 결과 모달
- **`PlayerStats.<game>` 필드**: (예: `games`, `wins`, 전용 지표)
- **리더보드 정렬 기준**:
- **결과 요약 모달 문구**: (승리/패배/무승부/기권/합의취소)
- **아바타 포인트 보상 조건**: (멀티플레이 비기권 승리 `+10`, 그 외 0)

### 5-8. 보안 규칙 & 테스트 시나리오
- **`firestore.rules` 추가/변경 항목**:
  - `isValidGame` / `isValidStats` / `isValidNewMatch` / `isValidMatchUpdate` / `isValidRoomCreate` / `avatarPointsMatchWinner` / (패턴 B) 서브컬렉션 규칙
- **단위 테스트 시나리오 (`<game>.test.ts`)**:
  1. 정상 게임 시작 → 종료 전체 시뮬레이션
  2. 특수 규칙/예외 엣지 케이스
  3. 봇 AI 합법 수 & 무한 루프 방지
  4. (패턴 B) 보안 규칙 허용 키·크기 제약 검증 시뮬레이션
- **배포 전 체크리스트**: 타입/빌드 통과, `firestore.rules` 배포 완료 여부

### 5-9. 구현 파일 목록 & MVP 범위 / 미결 질문
- **MVP 포함 범위**:
- **추후 확장(Out of Scope)**:
- **미결 질문 (확인이 필요한 기획 요소)**:
