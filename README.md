# BTC100K 터미널

![screenshot](docs/screenshot.png)

`bongchan.com/chart`("Bong 터미널")를 분석한 내용을 바탕으로 만든 **실시간 코인 차트 터미널**입니다.
빌드 과정이 없는 정적 사이트라서 아무 정적 호스팅(GitHub Pages, Netlify, Vercel, Cloudflare Pages)에 그대로 올리면 됩니다.

```bash
python3 -m http.server 8000   # → http://localhost:8000
```

---

## 1. 원본 사이트 분석 (bongchan.com/chart)

### 기술 스택
| 항목 | 원본 사이트 |
|---|---|
| 프레임워크 | **없음**. React, Next.js, Vue 없이 순수 JavaScript(Vanilla JS) + 직접 짠 HTML. 빌드 도구로 줄인(minify) 번들 `app.js`(약 970KB) 한 덩어리 |
| 차트 엔진 | **TradingView Lightweight Charts**를 고친 버전(`/chart/lightweight-charts-5.2.1-bong.js`)과 자체 엔진(`/chart/bce/bong.js`). `select.js`가 `?eng=bong|lwc`로 둘 중 하나를 고름 |
| 스타일 | 해시가 붙은 CSS 한 파일(`/chart-css/chart.<hash>.css`). CSS 변수로 테마 처리 |
| 폰트 | Google Fonts: Inter, DM Mono, Noto Sans KR |
| 다국어 | `i18n_ko.js` / `i18n_en.js` 사전 파일을 `document.write`로 불러옴. `?lang=`, localStorage, 브라우저 언어 순서로 고름 |
| 테마 | Dark(기본), Light, Kawaii, Pixel, Terminal. `<html>` 클래스(`.lt`, `.term` 등)로 바꿈 |
| 보안 | CSP nonce가 붙은 `<script>` 태그 |
| 자체 백엔드 | `https://api.bongchan.com` (REST + `wss://api.bongchan.com/ws`): 멤버 전용 지표, 청산 지도, 레이더 등 |
| 로그인 | 텔레그램 계정 로그인(`tglink.js`), 멤버 확인은 텔레그램 봇 |

### 주요 색상 (CSS 변수)
```
--bg: #0a0b0d  --panel: #101115  --panel2: #17191f  --fg: #f3f1ea
--muted: #8e9099  --acc / --up: #81D8D0 (티파니 민트)  --down: #EC4677 (핑크 레드)
```

### 데이터 소스
브라우저가 거래소 공개 API에 **직접** 연결하고, 자체 API는 가공한 데이터에만 씁니다.
- **Binance 선물**: `fapi.binance.com/fapi/v1/klines`, `ticker/24hr`, `depth`, `premiumIndex`, `openInterest`, `fundingRate`
  - WebSocket: `wss://fstream.binance.com/market/ws/<sym>@kline_<tf>`, `@aggTrade` / `public/ws`(호가)
- Binance 현물, Bybit, OKX, Upbit, Bithumb, Gate.io, HTX, Hyperliquid, Aster, Lighter(체결·청산을 여러 거래소에서 모아 보기)
- mempool.space(해시레이트), ForexFactory(경제 일정)

### 화면 구성
- **위 툴바**: 앱 전환 메뉴(터미널/트레이닝/가상매매/테마), 종목 버튼, 현재가와 등락, 시간봉 버튼, 차트 종류, 지표, Bong 도구(스카우트, 레이더, 플로우, 트레커, 공포·탐욕 지수, 온체인 …), 시계와 시간대, 레이아웃 저장, 분할 보기, 전체 화면, 설정, 공유
- **왼쪽**: 작도 도구
- **가운데**: 차트와 범례(OHLC와 지표 값)
- **아래 바**: 기간(1일, 5일, 1개월, 3개월, 1년, 전체), 날짜로 이동, 바 리플레이, 법적 고지 링크, 실시간 연결 표시, % 스케일, 언어
- **오른쪽 창 + 아이콘 바**: 리스트(관심 종목), 호가와 체결, 체결/청산/버블, 뉴스, 급등·급락, 신호 등

---

## 2. 이 저장소에서 만든 것

원본의 **구조, 기술 스택, 데이터 흐름**을 같은 방식으로 다시 만들었습니다.
원본의 브랜드, 로고, 문구, 멤버 전용 기능은 가져오지 않았습니다.

| 기능 | 구현 |
|---|---|
| 캔들 차트 | Lightweight Charts v5.3(`vendor/` 안에 포함). 캔들, 할로우, 하이킨 아시, 바, 라인, 영역 |
| 실시간 갱신 | Binance 선물 WebSocket(`/market` 경로, 안 되면 예전 경로로 자동 전환), 끊기면 자동 재연결 |
| 과거 데이터 무한 스크롤 | 차트 왼쪽 끝에 가까워지면 `endTime`으로 이전 봉을 더 불러옴 |
| 시간봉 | 1분, 3분, 5분, 15분, 30분, 1시간, 4시간, 1일, 1주, 1달 |
| 기간 버튼 | 1일, 5일, 1개월, 3개월, 1년, 전체(알맞은 시간봉으로 자동 전환) |
| **BTC100K Signal** | 여러 시간봉 추세 리본(띠·중심선·빠른 선), 롱/숏 신호 동그라미, ⚡ 바닥 반전, ▼ 고점 반전, 성적표(추세, 펀딩비, 신호별 횟수와 적중률). 원본 Bong Signal은 서버에서 계산해 알고리즘이 공개되지 않으므로, 같은 화면 구성에 자체 알고리즘을 씀 (`js/signal.js` 맨 위 설명 참고) |
| 지표 | 이동평균선 5줄(SMA 9·20·60·100·200, 기본으로 켜짐), 볼린저 밴드, 일목균형표, 지그재그, VWAP, RSI, MACD, 스토캐스틱, 거래량, CVD, 펀딩비, 미결제약정(OI). 묶음별 설명이 있는 지표 창에서 켜고 끔 |
| 범례 | 마우스 위치의 OHLC, 등락, 거래량, 지표 값 |
| 리스트 | 전체 USDT 무기한 종목, 실시간 가격 깜빡임, 정렬, 검색, 즐겨찾기(★), 카테고리(전체/즐겨찾기/메이저/상승/하락) |
| 호가와 체결 | 20단계 호가, 누적 막대, 스프레드, 실시간 체결(10만 달러 넘는 큰 체결은 강조) |
| 청산 | Binance 모든 코인 강제 청산 실시간 피드, 롱/숏 합계 |
| 시장 정보 | 마크·인덱스 가격, 펀딩비, 다음 펀딩까지 남은 시간, 미결제약정, 24시간 통계 |
| 기타 | 종목 검색 창(아무 글자나 치면 열림), 다크/라이트 테마, 한국어/영어, 시간대 고르기, % 스케일, 로그 스케일, 차트 그림 저장, 전체 화면, 오른쪽 창 너비 조절, 모바일 화면, 설정 저장(localStorage), URL 공유(`?symbol=ETHUSDT&tf=15m`) |

### 파일 구조
```
index.html            화면 뼈대
css/style.css         테마 변수와 레이아웃
js/i18n.js            한국어/영어 사전
js/indicators.js      SMA, EMA, BB, RSI, MACD, VWAP, ATR, 일목, 지그재그, 스토캐스틱, CVD, 하이킨 아시
js/signal.js          BTC100K Signal 계산과 그리기 (Lightweight Charts primitive)
js/app.js             차트, 데이터, WebSocket, 화면 동작
vendor/               Lightweight Charts (Apache-2.0, TradingView)
```

### 참고
- Binance API는 일부 국가(예: 미국 IP)에서 막혀 있습니다. 그런 곳에서는 데이터가 오지 않습니다.
- Lightweight Charts 라이선스에 따라 차트 왼쪽 아래의 TradingView 로고(attribution)는 남겨 두었습니다.
