// Tiny i18n: ko / en. Language comes from ?lang=, localStorage, then the browser.
(() => {
  const DICT = {
    ko: {
      title: 'BTC100K 터미널', symSearch: '종목 찾기', searchSymbol: '종목 찾기 (예: BTC, SOL)', chartType: '차트 종류',
      indicators: '지표', timezone: '시간대', theme: '테마 바꾸기', screenshot: '차트 그림 저장', fullscreen: '전체 화면',
      live: '실시간', connecting: '연결 중', offline: '끊김', pctScale: '퍼센트 스케일', logScale: '로그 스케일',
      watchlist: '리스트', colSymbol: '종목', colLast: '현재가', colPct: '일봉', colVol: '거래대금',
      orderbook: '호가', price: '가격', qty: '수량', total: '누적', trades: '체결', time: '시간',
      liquidations: '청산', liqSub: '바이낸스 · 모든 코인', since: '접속 후 합계', coin: '코인', amount: '금액', waiting: '기다리는 중…',
      marketInfo: '시장 정보', all: '전체', fav: '즐겨찾기', majors: '메이저', gainers: '상승', losers: '하락',
      candles: '캔들', hollow: '할로우 캔들', heikin: '하이킨 아시', bars: '바', line: '라인', area: '영역',
      overlays: '차트 위', panes: '아래 창', volume: '거래량',
      r1d: '1일', r5d: '5일', r1m: '1개월', r3m: '3개월', r1y: '1년', rall: '전체',
      tfMin: '분', tfHour: '시간', tfDay: '일', tfWeek: '주',
      funding: '펀딩비', nextFunding: '다음 펀딩까지', markPrice: '마크 가격', indexPrice: '인덱스 가격', oi: '미결제약정',
      high24: '24시간 고가', low24: '24시간 저가', vol24: '24시간 거래대금', trades24: '24시간 체결 수',
      searchInd: '지표 찾기', gSig: 'BTC100K 지표', gTrend: '추세', gOsc: '오실레이터 (아래 칸)', gMkt: '시장 자료',
      iSig: 'BTC100K Signal', dSig: '추세 리본 · 롱/숏 신호 동그라미 · ⚡ 바닥 반전 · ▼ 고점 반전 · 성적표',
      iMa: '이동평균선', dMa: 'SMA 9 · 20 · 60 · 100 · 200', iBb: '볼린저밴드', dBb: '20봉 평균 ± 표준편차 2배',
      iIchi: '일목균형표', dIchi: '전환선 · 기준선 · 후행 스팬 · 선행 스팬', iZz: '지그재그', dZz: '번갈아 나오는 고점·저점을 이어 큰 흐름만 · 꼭짓점 가격·변동 %',
      iVwap: 'VWAP', dVwap: '하루 단위 거래량 가중 평균가 (UTC 0시 기준)', iRsi: 'RSI', dRsi: '상대 강도 지수 14',
      iMacd: 'MACD', dMacd: '12 · 26 · 9', iStoch: '스토캐스틱', dStoch: '%K 14 · %D 3',
      dVol: '봉마다 거래량 막대', iCvd: 'CVD', dCvd: '누적 거래량 델타: 시장가 매수 - 매도 (불러온 구간부터)',
      iFund: '펀딩비', dFund: '바이낸스 8시간 펀딩비 기록 (%)', iOi: '미결제약정 (OI)', dOi: '바이낸스 미결제약정 금액 (최근 30일까지)',
      scTitle: '성적표', scTrend: '추세', scUp: '상승', scDn: '하락', scNeu: '중립', scSig: '신호', scN: '횟수', scHit: '봉 뒤 적중',
      scLong: '롱', scShort: '숏', scBolt: '바닥 반전', scTop: '고점 반전',
      loadFail: '데이터를 불러오지 못했어요', saved: '그림을 저장했어요', longLiq: '롱', shortLiq: '숏',
    },
    en: {
      title: 'BTC100K Terminal', symSearch: 'Symbol search', searchSymbol: 'Search symbol (e.g. BTC, SOL)', chartType: 'Chart type',
      indicators: 'Indicators', timezone: 'Time zone', theme: 'Toggle theme', screenshot: 'Save chart image', fullscreen: 'Fullscreen',
      live: 'Live', connecting: 'Connecting', offline: 'Offline', pctScale: 'Percent scale', logScale: 'Log scale',
      watchlist: 'Watchlist', colSymbol: 'Symbol', colLast: 'Last', colPct: '24h', colVol: 'Volume',
      orderbook: 'Order book', price: 'Price', qty: 'Size', total: 'Total', trades: 'Trades', time: 'Time',
      liquidations: 'Liquidations', liqSub: 'Binance · all coins', since: 'since you opened', coin: 'Coin', amount: 'Value', waiting: 'Waiting…',
      marketInfo: 'Market info', all: 'All', fav: 'Favorites', majors: 'Majors', gainers: 'Gainers', losers: 'Losers',
      candles: 'Candles', hollow: 'Hollow candles', heikin: 'Heikin Ashi', bars: 'Bars', line: 'Line', area: 'Area',
      overlays: 'Overlays', panes: 'Panes', volume: 'Volume',
      r1d: '1D', r5d: '5D', r1m: '1M', r3m: '3M', r1y: '1Y', rall: 'All',
      tfMin: 'm', tfHour: 'h', tfDay: 'D', tfWeek: 'W',
      funding: 'Funding rate', nextFunding: 'Next funding', markPrice: 'Mark price', indexPrice: 'Index price', oi: 'Open interest',
      high24: '24h high', low24: '24h low', vol24: '24h volume', trades24: '24h trades',
      searchInd: 'Search indicators', gSig: 'BTC100K indicators', gTrend: 'Trend', gOsc: 'Oscillators (pane)', gMkt: 'Market data',
      iSig: 'BTC100K Signal', dSig: 'Trend ribbon · long/short dots · ⚡ bottom reversal · ▼ top reversal · scorecard',
      iMa: 'Moving averages', dMa: 'SMA 9 · 20 · 60 · 100 · 200', iBb: 'Bollinger Bands', dBb: '20-bar mean ± 2 std dev',
      iIchi: 'Ichimoku', dIchi: 'Conversion · base · lagging span · leading spans', iZz: 'ZigZag', dZz: 'Connects alternating swing highs and lows · pivot price and % move',
      iVwap: 'VWAP', dVwap: 'Daily volume-weighted average price (resets 00:00 UTC)', iRsi: 'RSI', dRsi: 'Relative strength index 14',
      iMacd: 'MACD', dMacd: '12 · 26 · 9', iStoch: 'Stochastic', dStoch: '%K 14 · %D 3',
      dVol: 'Volume bars', iCvd: 'CVD', dCvd: 'Cumulative volume delta: taker buys - sells (from loaded range)',
      iFund: 'Funding rate', dFund: 'Binance 8-hour funding history (%)', iOi: 'Open interest', dOi: 'Binance open interest value (last 30 days)',
      scTitle: 'scorecard', scTrend: 'Trend', scUp: 'Up', scDn: 'Down', scNeu: 'Neutral', scSig: 'Signal', scN: 'Count', scHit: ' bars hit',
      scLong: 'Long', scShort: 'Short', scBolt: 'Bottom rev.', scTop: 'Top rev.',
      loadFail: 'Failed to load data', saved: 'Image saved', longLiq: 'Long', shortLiq: 'Short',
    },
  };
  const ok = v => (v === 'ko' || v === 'en' ? v : '');
  const q = ok(new URLSearchParams(location.search).get('lang'));
  let L = q;
  try { if (q) localStorage.setItem('k100.lang', q); L = L || ok(localStorage.getItem('k100.lang')); } catch (e) {}
  if (!L) L = /^ko/i.test(navigator.language || '') ? 'ko' : 'en';
  document.documentElement.lang = L;

  const t = k => (DICT[L] && DICT[L][k]) || DICT.ko[k] || k;
  const apply = (root = document) => {
    root.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
    root.querySelectorAll('[data-t-title]').forEach(el => { el.title = t(el.dataset.tTitle); el.setAttribute('aria-label', el.title); });
    root.querySelectorAll('[data-t-ph]').forEach(el => { el.placeholder = t(el.dataset.tPh); });
    document.title = t('title');
  };
  const setLang = l => { try { localStorage.setItem('k100.lang', l); } catch (e) {} const u = new URL(location.href); u.searchParams.delete('lang'); location.replace(u.href); };

  window.I18N = { lang: L, t, apply, setLang };
})();
