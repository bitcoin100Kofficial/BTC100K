// BTC100K Terminal — real-time crypto chart terminal.
// Chart: TradingView Lightweight Charts v5. Data: Binance USDⓈ-M futures public REST + WebSocket.
(() => {
  const LWC = window.LightweightCharts;
  const { t } = window.I18N;
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  const REST = 'https://fapi.binance.com';
  // Binance moved futures streams to /market (klines, trades, tickers, liquidations) and /public (depth).
  // The legacy root path is kept as a fallback.
  const WS_BASES = {
    market: ['wss://fstream.binance.com/market/stream?streams=', 'wss://fstream.binance.com/stream?streams='],
    public: ['wss://fstream.binance.com/public/stream?streams=', 'wss://fstream.binance.com/stream?streams='],
  };

  const TFS = ['1m', '3m', '5m', '15m', '30m', '1h', '4h', '1d', '1w', '1M'];
  const TF_SEC = { '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800, '1M': 2592000 };
  const RANGES = [['1d', 'r1d', '5m', 86400], ['5d', 'r5d', '15m', 5 * 86400], ['1m', 'r1m', '1h', 30 * 86400], ['3m', 'r3m', '4h', 90 * 86400], ['1y', 'r1y', '1d', 365 * 86400], ['all', 'rall', '1w', 0]];
  const CTYPES = ['candles', 'hollow', 'heikin', 'bars', 'line', 'area'];
  // Indicator catalog: group, i18n name/description keys.
  const INDS = {
    sig: { group: 'gSig', name: 'iSig', desc: 'dSig', color: '#81d8d0' },
    ma: { group: 'gTrend', name: 'iMa', desc: 'dMa', color: '#81d8d0' },
    bb: { group: 'gTrend', name: 'iBb', desc: 'dBb', color: '#a8e6e0' },
    ichi: { group: 'gTrend', name: 'iIchi', desc: 'dIchi', color: '#5b8dff' },
    zz: { group: 'gTrend', name: 'iZz', desc: 'dZz', color: '#ffd54f' },
    vwap: { group: 'gTrend', name: 'iVwap', desc: 'dVwap', color: '#d97df0' },
    rsi: { group: 'gOsc', name: 'iRsi', desc: 'dRsi', color: '#81d8d0' },
    macd: { group: 'gOsc', name: 'iMacd', desc: 'dMacd', color: '#5fa8ff' },
    stoch: { group: 'gOsc', name: 'iStoch', desc: 'dStoch', color: '#81d8d0' },
    vol: { group: 'gMkt', name: 'volume', desc: 'dVol' },
    cvd: { group: 'gMkt', name: 'iCvd', desc: 'dCvd', color: '#81d8d0' },
    fund: { group: 'gMkt', name: 'iFund', desc: 'dFund', color: '#81d8d0' },
    oi: { group: 'gMkt', name: 'iOi', desc: 'dOi', color: '#ffa726' },
  };
  // Default moving-average set: length, type, color (null = theme foreground).
  const MA_LINES = [[9, 'sma', '#f06292'], [20, 'sma', '#81d8d0'], [60, 'sma', '#ffa726'], [100, 'sma', null], [200, 'sma', '#9575cd']];
  // Binance openInterestHist periods by chart timeframe.
  const OI_PERIOD = { '1m': '5m', '3m': '5m', '5m': '5m', '15m': '15m', '30m': '30m', '1h': '1h', '4h': '4h', '1d': '1d', '1w': '1d', '1M': '1d' };
  const MAJORS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'BNBUSDT', 'DOGEUSDT', 'ADAUSDT', 'AVAXUSDT', 'LINKUSDT', 'SUIUSDT', 'TRXUSDT', 'TONUSDT'];
  const COIN_COLORS = { BTC: '#f7931a', ETH: '#8c8cff', SOL: '#14f195', XRP: '#d1d4dc', DOGE: '#c2a633', BNB: '#f3ba2f', ADA: '#3c6ae0', AVAX: '#e84142', LINK: '#2a5ada', SUI: '#4da2ff' };
  const TZS = ['local', 'UTC', 'Asia/Seoul', 'Asia/Tokyo', 'Europe/London', 'America/New_York'];

  // ---------- config (persisted) ----------
  const DEF = { sym: 'BTCUSDT', tf: '1h', ctype: 'candles', inds: { sig: true, ma: true, vol: true, bb: false, ichi: false, zz: false, vwap: false, rsi: false, macd: false, stoch: false, cvd: false, fund: false, oi: false }, tz: 'local', pane: 'watch', rightW: 340, favs: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'], wlSort: ['vol', -1], wlCat: 'all', scale: 0 };
  let cfg;
  try { cfg = Object.assign({}, DEF, JSON.parse(localStorage.getItem('k100.cfg2') || '{}')); cfg.inds = Object.assign({}, DEF.inds, cfg.inds); } catch (e) { cfg = structuredClone(DEF); }
  const qs = new URLSearchParams(location.search);
  if (/^[A-Z0-9]{3,20}$/.test((qs.get('symbol') || '').toUpperCase())) cfg.sym = qs.get('symbol').toUpperCase();
  if (TFS.includes(qs.get('tf'))) cfg.tf = qs.get('tf');
  const save = () => { try { localStorage.setItem('k100.cfg2', JSON.stringify(cfg)); } catch (e) {} };

  // ---------- helpers ----------
  const symInfo = new Map(); // symbol -> { base, prec, tick, qtyPrec }
  const tickers = new Map(); // symbol -> { last, pct, vol, high, low, open }
  const baseOf = s => (symInfo.get(s) || {}).base || s.replace(/USDT$/, '');
  const precOf = s => { const i = symInfo.get(s); return i ? i.prec : 2; };
  const fmtP = (v, s = cfg.sym) => (v == null || isNaN(v) ? '-' : Number(v).toLocaleString('en-US', { minimumFractionDigits: precOf(s), maximumFractionDigits: precOf(s) }));
  const fmtUsd = v => { const a = Math.abs(v); return '$' + (a >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : a >= 1e3 ? (v / 1e3).toFixed(1) + 'K' : v.toFixed(0)); };
  const fmtQ = v => { const a = Math.abs(v); return a >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : a >= 1e3 ? (v / 1e3).toFixed(2) + 'K' : a >= 1 ? v.toFixed(3) : v.toPrecision(3); };
  const fmtPct = v => (v >= 0 ? '+' : '') + v.toFixed(2) + '%';
  const tzOpt = () => (cfg.tz === 'local' ? {} : { timeZone: cfg.tz });
  const fmtTime = (ms, sec = true) => new Date(ms).toLocaleTimeString('en-GB', { hour12: false, ...tzOpt(), ...(sec ? {} : { second: undefined }) });
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const alpha = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  const toast = msg => { const e = el('div', 'toast', msg); $('#toasts').append(e); setTimeout(() => e.remove(), 2600); };
  const getJSON = async url => { const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url); return r.json(); };

  // ---------- chart ----------
  const chartEl = $('#chart');
  const tzParts = (sec, opts) => new Intl.DateTimeFormat('en-GB', { hour12: false, ...tzOpt(), ...opts }).format(new Date(sec * 1000));
  const chart = LWC.createChart(chartEl, {
    autoSize: true,
    layout: { attributionLogo: true, fontFamily: getComputedStyle(document.body).fontFamily, fontSize: 11 },
    crosshair: { mode: LWC.CrosshairMode.Normal },
    rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.08, bottom: 0.08 } },
    timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 8, barSpacing: 7 },
    localization: {
      timeFormatter: sec => tzParts(sec, TF_SEC[cfg.tf] >= 86400 ? { year: '2-digit', month: 'short', day: '2-digit' } : { year: '2-digit', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
    },
  });
  chart.timeScale().applyOptions({
    tickMarkFormatter: (sec, type) => {
      const T = LWC.TickMarkType;
      if (type === T.Year) return tzParts(sec, { year: 'numeric' });
      if (type === T.Month) return tzParts(sec, { month: 'short' });
      if (type === T.DayOfMonth) return tzParts(sec, { day: 'numeric' });
      return tzParts(sec, { hour: '2-digit', minute: '2-digit' });
    },
  });

  const themeChart = () => {
    const bg = css('--bg'), fg = css('--muted'), line = css('--line');
    chart.applyOptions({
      layout: { background: { type: 'solid', color: bg }, textColor: fg, panes: { separatorColor: line, separatorHoverColor: css('--line2') } },
      grid: { vertLines: { color: line }, horzLines: { color: line } },
      crosshair: { vertLine: { color: css('--faint'), labelBackgroundColor: css('--panel2') }, horzLine: { color: css('--faint'), labelBackgroundColor: css('--panel2') } },
    });
  };

  let bars = [];          // raw klines {time, open, high, low, close, volume}
  let mainSeries = null;
  let indSeries = [];     // [{key, series, calc: bars => data[]}]
  let loadToken = 0, loadingOlder = false, exhausted = false;

  const upC = () => css('--up'), dnC = () => css('--down');

  const buildMain = () => {
    detachSignal();
    if (mainSeries) chart.removeSeries(mainSeries);
    const up = upC(), dn = dnC(), p = precOf(cfg.sym), tick = (symInfo.get(cfg.sym) || {}).tick || 0.01;
    const priceFormat = { type: 'custom', minMove: tick, formatter: v => v.toLocaleString('en-US', { minimumFractionDigits: p, maximumFractionDigits: p }) };
    const ct = cfg.ctype;
    if (ct === 'line') mainSeries = chart.addSeries(LWC.LineSeries, { color: css('--acc'), lineWidth: 2, priceFormat });
    else if (ct === 'area') mainSeries = chart.addSeries(LWC.AreaSeries, { lineColor: css('--acc'), topColor: alpha(css('--acc'), 0.3), bottomColor: alpha(css('--acc'), 0), lineWidth: 2, priceFormat });
    else if (ct === 'bars') mainSeries = chart.addSeries(LWC.BarSeries, { upColor: up, downColor: dn, priceFormat });
    else mainSeries = chart.addSeries(LWC.CandlestickSeries, {
      upColor: ct === 'hollow' ? 'rgba(0,0,0,0)' : up, downColor: dn, borderUpColor: up, borderDownColor: dn, wickUpColor: up, wickDownColor: dn, priceFormat,
    });
    mainSeries.priceScale().applyOptions({ mode: cfg.scale });
  };

  const view = () => (cfg.ctype === 'heikin' ? window.IND.heikin(bars) : bars);
  const toMain = b => (cfg.ctype === 'line' || cfg.ctype === 'area' ? { time: b.time, value: b.close } : { time: b.time, open: b.open, high: b.high, low: b.low, close: b.close });

  // Snap an external timestamp (sec) to the bar that contains it.
  const snapToBar = t => {
    let lo = 0, hi = bars.length - 1;
    if (hi < 0 || t < bars[0].time) return null;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (bars[m].time <= t) lo = m; else hi = m - 1; }
    return bars[lo].time;
  };
  const snapSeries = pts => { const m = new Map(); for (const p of pts) { const t = snapToBar(p.time); if (t != null) m.set(t, p.value); } return [...m].map(([time, value]) => ({ time, value })); };

  let ext = { fund: [], oi: [] };
  const loadExt = async () => {
    const my = loadToken, sym = cfg.sym;
    const jobs = [];
    if (cfg.inds.fund) jobs.push(getJSON(`${REST}/fapi/v1/fundingRate?symbol=${sym}&limit=1000`).then(r => { ext.fund = r.map(x => ({ time: Math.floor(x.fundingTime / 1000), value: +x.fundingRate * 100 })); }).catch(() => {}));
    if (cfg.inds.oi) jobs.push(getJSON(`${REST}/futures/data/openInterestHist?symbol=${sym}&period=${OI_PERIOD[cfg.tf]}&limit=500`).then(r => { ext.oi = r.map(x => ({ time: Math.floor(x.timestamp / 1000), value: +x.sumOpenInterestValue })); }).catch(() => {}));
    await Promise.all(jobs);
    if (my === loadToken) refreshIndicators(true);
  };

  // BTC100K Signal overlay + scorecard.
  let sigOverlay = null, sigRes = null, sigPulse = null;
  const sigColors = () => ({ up: css('--up'), dn: css('--down'), neu: '#8e9099', fast: '#ffeb3b', long: '#ff9800', short: '#f06292', bolt: '#ffd600', top: '#f06292' });
  const detachSignal = () => { if (sigOverlay && mainSeries) { try { mainSeries.detachPrimitive(sigOverlay); } catch (e) {} } sigOverlay = null; sigRes = null; clearInterval(sigPulse); $('#score').hidden = true; };
  const refreshSignal = () => {
    if (!cfg.inds.sig || !bars.length) return;
    if (!sigOverlay) { sigOverlay = new window.SIGNAL.Overlay(sigColors); mainSeries.attachPrimitive(sigOverlay); }
    const v = view();
    sigRes = window.SIGNAL.compute(v, TF_SEC[cfg.tf], { evalHours: Math.max(1, TF_SEC[cfg.tf] * 24 / 3600) });
    sigOverlay.setData(v, sigRes);
    clearInterval(sigPulse);
    if (sigRes.marks.some(m => m.live)) sigPulse = setInterval(() => sigOverlay && sigOverlay.req && sigOverlay.req(), 80);
    renderScore();
  };
  const renderScore = () => {
    const tb = $('#score');
    if (!sigRes) { tb.hidden = true; return; }
    tb.hidden = false;
    const tr = sigRes.trend, C = sigColors();
    const fr = markData && markData.s === cfg.sym ? +markData.r * 100 : null;
    const row = (k, label, col) => { const s = sigRes.score[k]; return `<tr><td style="color:${col}">${label}</td><td>${s.n}</td><td>${s.n ? Math.round(s.hit / s.n * 100) + '%' : '-'}</td></tr>`; };
    tb.innerHTML = `<tr><td class="h" colspan="3">${t('iSig')} ${t('scTitle')}</td></tr>
      <tr><td class="k">${t('scTrend')}</td><td colspan="2" style="color:${tr > 0 ? C.up : tr < 0 ? C.dn : C.neu}">${t(tr > 0 ? 'scUp' : tr < 0 ? 'scDn' : 'scNeu')}</td></tr>
      <tr><td class="k">${t('funding')}</td><td colspan="2" class="${fr == null ? '' : fr >= 0 ? 'up' : 'down'}">${fr == null ? '-' : fr.toFixed(4) + '%'}</td></tr>
      <tr><td class="k">${t('scSig')}</td><td class="k">${t('scN')}</td><td class="k">${sigRes.evalBars}${t('scHit')}</td></tr>
      ${row('long', '● ' + t('scLong'), C.long)}${row('short', '● ' + t('scShort'), C.short)}${row('bolt', '⚡ ' + t('scBolt'), C.bolt)}${row('top', '▼ ' + t('scTop'), C.top)}`;
  };

  const buildIndicators = () => {
    indSeries.forEach(x => chart.removeSeries(x.series));
    indSeries = [];
    detachSignal();
    const I = window.IND, up = upC(), dn = dnC(), fg = css('--fg');
    const add = (key, type, opts, calc, pane = 0, color, extra = {}) => {
      const s = chart.addSeries(type, { priceLineVisible: false, lastValueVisible: pane > 0, ...opts }, pane);
      indSeries.push({ key, series: s, calc, color, ...extra });
      return s;
    };
    const line = (key, color, calc, pane = 0, opts = {}, extra = {}) => add(key, LWC.LineSeries, { color, lineWidth: 1.5, crosshairMarkerVisible: false, ...opts }, calc, pane, color, extra);
    const on = cfg.inds;
    if (on.vol) {
      const s = add('vol', LWC.HistogramSeries, { priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false }, bs => bs.map(b => ({ time: b.time, value: b.volume, color: alpha(b.close >= b.open ? up : dn, 0.45) })), 0, null, { raw: true, noLegend: true });
      s.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    }
    if (on.ma) for (const [len, type, col] of MA_LINES) line('ma', col || fg, bs => (type === 'ema' ? I.ema(bs, len) : I.sma(bs, len)), 0, { lineWidth: 1 }, { sub: String(len) });
    if (on.bb) {
      const c = INDS.bb.color;
      line('bb', c, bs => I.bb(bs).up, 0, { lineWidth: 1 });
      line('bb', alpha(c, 0.6), bs => I.bb(bs).mid, 0, { lineWidth: 1, lineStyle: 2 });
      line('bb', c, bs => I.bb(bs).lo, 0, { lineWidth: 1 });
    }
    if (on.ichi) {
      const ich = bs => I.ichimoku(bs, TF_SEC[cfg.tf]);
      line('ichi', '#5b8dff', bs => ich(bs).tenkan, 0, { lineWidth: 1 }, { full: true });
      line('ichi', '#f0564a', bs => ich(bs).kijun, 0, { lineWidth: 1 }, { full: true });
      line('ichi', '#66bb6a', bs => ich(bs).lag, 0, { lineWidth: 1 }, { full: true });
      line('ichi', alpha(up, 0.7), bs => ich(bs).a, 0, { lineWidth: 1 }, { full: true });
      line('ichi', alpha(dn, 0.7), bs => ich(bs).b, 0, { lineWidth: 1 }, { full: true });
    }
    if (on.zz) {
      const s = line('zz', INDS.zz.color, bs => I.zigzag(bs).map(p => ({ time: p.time, value: p.value })), 0, { lineWidth: 2 }, { full: true, noLegend: true });
      indSeries[indSeries.length - 1].markers = LWC.createSeriesMarkers(s, []);
      indSeries[indSeries.length - 1].markCalc = bs => { const z = I.zigzag(bs); return z.map((p, k) => ({ time: p.time, position: p.hi ? 'aboveBar' : 'belowBar', shape: 'circle', size: 0.1, color: INDS.zz.color, text: k ? `${fmtP(p.value)} (${fmtPct((p.value - z[k - 1].value) / z[k - 1].value * 100)})` : fmtP(p.value) })); };
    }
    if (on.vwap) line('vwap', INDS.vwap.color, bs => I.vwap(bs));
    let pane = 1;
    const sub = () => pane++;
    if (on.rsi) {
      const s = line('rsi', INDS.rsi.color, bs => I.rsi(bs), pane, { priceFormat: { type: 'price', precision: 1, minMove: 0.1 } });
      s.createPriceLine({ price: 70, color: css('--faint'), lineStyle: 2, lineWidth: 1, axisLabelVisible: false });
      s.createPriceLine({ price: 30, color: css('--faint'), lineStyle: 2, lineWidth: 1, axisLabelVisible: false });
      sub();
    }
    if (on.macd) {
      add('macd', LWC.HistogramSeries, { lastValueVisible: false }, bs => I.macd(bs).hist.map(p => ({ ...p, color: alpha(p.value >= 0 ? up : dn, 0.6) })), pane, null, { noLegend: true });
      line('macd', '#5fa8ff', bs => I.macd(bs).line, pane);
      line('macd', '#ff8a3d', bs => I.macd(bs).signal, pane);
      sub();
    }
    if (on.stoch) {
      const s = line('stoch', up, bs => I.stoch(bs).k, pane, { priceFormat: { type: 'price', precision: 1, minMove: 0.1 } });
      line('stoch', '#f27a9e', bs => I.stoch(bs).d, pane);
      s.createPriceLine({ price: 80, color: css('--faint'), lineStyle: 2, lineWidth: 1, axisLabelVisible: false });
      s.createPriceLine({ price: 20, color: css('--faint'), lineStyle: 2, lineWidth: 1, axisLabelVisible: false });
      sub();
    }
    if (on.cvd) { line('cvd', INDS.cvd.color, bs => I.cvd(bs), pane, { priceFormat: { type: 'volume' } }, { raw: true, full: true }); sub(); }
    if (on.fund) {
      add('fund', LWC.HistogramSeries, { priceFormat: { type: 'price', precision: 4, minMove: 0.0001 } }, () => snapSeries(ext.fund).map(p => ({ ...p, color: p.value >= 0 ? up : dn })), pane, up, { full: true, ext: true });
      sub();
    }
    if (on.oi) { add('oi', LWC.AreaSeries, { lineColor: INDS.oi.color, topColor: alpha(INDS.oi.color, 0.25), bottomColor: alpha(INDS.oi.color, 0), lineWidth: 1.5, priceFormat: { type: 'volume' } }, () => snapSeries(ext.oi), pane, INDS.oi.color, { full: true, ext: true }); sub(); }
    chart.panes().forEach((p, i) => { if (i > 0) p.setHeight(100); });
    refreshIndicators(true);
    if (on.fund || on.oi) loadExt();
  };

  const refreshIndicators = full => {
    const v = view();
    for (const x of indSeries) {
      if (x.ext && !full) continue;
      const data = x.calc(x.raw ? bars : v);
      if (full || x.full) x.series.setData(data);
      else if (data.length) x.series.update(data[data.length - 1]);
      if (x.markers) x.markers.setMarkers(x.markCalc(v));
    }
    refreshSignal();
  };

  const setAll = () => {
    mainSeries.setData(view().map(toMain));
    refreshIndicators(true);
    renderLegend();
  };

  const parseK = k => ({ time: Math.floor(k[0] / 1000), open: +k[1], high: +k[2], low: +k[3], close: +k[4], volume: +k[5], tb: +k[9] || 0 });

  const loadBars = async (range) => {
    const my = ++loadToken;
    exhausted = false;
    bars = [];
    buildMain();
    try {
      const raw = await getJSON(`${REST}/fapi/v1/klines?symbol=${cfg.sym}&interval=${cfg.tf}&limit=1500`);
      if (my !== loadToken) return;
      bars = raw.map(parseK);
      buildIndicators();
      setAll();
      if (range) {
        const now = Math.floor(Date.now() / 1000);
        if (range[3]) chart.timeScale().setVisibleRange({ from: now - range[3], to: now });
        else chart.timeScale().fitContent();
      } else chart.timeScale().resetTimeScale();
    } catch (e) {
      console.error(e);
      if (my === loadToken) toast(t('loadFail'));
    }
    hideSplash();
  };

  // Infinite history: fetch older bars when scrolled near the left edge.
  chart.timeScale().subscribeVisibleLogicalRangeChange(async r => {
    if (!r || r.from > 30 || loadingOlder || exhausted || !bars.length) return;
    loadingOlder = true;
    const my = loadToken;
    try {
      const raw = await getJSON(`${REST}/fapi/v1/klines?symbol=${cfg.sym}&interval=${cfg.tf}&limit=1000&endTime=${bars[0].time * 1000 - 1}`);
      if (my !== loadToken) return;
      if (!raw.length) { exhausted = true; return; }
      bars = raw.map(parseK).concat(bars);
      setAll();
    } catch (e) { console.error(e); } finally { loadingOlder = false; }
  });

  // Live kline update from the WebSocket.
  let rafPending = false;
  const onKline = k => {
    if (k.s !== cfg.sym || k.i !== cfg.tf || !bars.length) return;
    const b = { time: Math.floor(k.t / 1000), open: +k.o, high: +k.h, low: +k.l, close: +k.c, volume: +k.v, tb: +k.V || 0 };
    const last = bars[bars.length - 1];
    if (b.time === last.time) bars[bars.length - 1] = b;
    else if (b.time > last.time) bars.push(b);
    else return;
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      const v = view();
      mainSeries.update(toMain(v[v.length - 1]));
      refreshIndicators(false);
      if (!hovering) renderLegend();
    });
  };

  // ---------- legend ----------
  let hovering = false;
  const renderLegend = (param) => {
    const v = view();
    if (!v.length) return;
    let b = v[v.length - 1], idx = v.length - 1;
    if (param && param.time != null) { const i = v.findIndex(x => x.time === param.time); if (i >= 0) { b = v[i]; idx = i; } }
    const prev = v[idx - 1] || b, ch = b.close - prev.close, cls = ch >= 0 ? 'up' : 'down';
    const vol = bars[idx] ? bars[idx].volume : 0;
    let indHtml = '';
    const keys = [...new Set(indSeries.filter(x => !x.noLegend).map(x => x.key))];
    for (const key of keys) {
      const vals = indSeries.filter(y => y.key === key && !y.noLegend).map(y => {
        const d = param && param.seriesData ? param.seriesData.get(y.series) : null;
        const val = d ? d.value : (y.series.data().slice(-1)[0] || {}).value;
        const txt = val == null ? '-' : ['rsi', 'stoch'].includes(key) ? val.toFixed(1) : key === 'fund' ? val.toFixed(4) + '%' : ['cvd', 'oi'].includes(key) ? fmtQ(val) : fmtP(val);
        return `<span style="color:${y.color}">${y.sub ? `<small>${y.sub}</small> ` : ''}${txt}</span>`;
      });
      indHtml += `<div class="ind"><em>${t(INDS[key].name)}</em>${vals.join(' ')}</div>`;
    }
    if (cfg.inds.sig && sigRes) {
      const tr = sigRes.trend, C = sigColors();
      indHtml = `<div class="ind"><em>${t('iSig')}</em><span style="color:${tr > 0 ? C.up : tr < 0 ? C.dn : C.neu}">${t(tr > 0 ? 'scUp' : tr < 0 ? 'scDn' : 'scNeu')}</span></div>` + indHtml;
    }
    $('#lg').innerHTML = `<div class="r1"><b>${baseOf(cfg.sym)}USDT · ${tfLabel(cfg.tf)} · Binance</b></div>
      <div class="ohlc"><i>O <span class="${cls}">${fmtP(b.open)}</span></i><i>H <span class="${cls}">${fmtP(b.high)}</span></i><i>L <span class="${cls}">${fmtP(b.low)}</span></i><i>C <span class="${cls}">${fmtP(b.close)}</span></i><i class="${cls}">${ch >= 0 ? '+' : ''}${fmtP(ch)} (${fmtPct(prev.close ? ch / prev.close * 100 : 0)})</i>${cfg.inds.vol ? `<i>Vol ${fmtQ(vol)}</i>` : ''}</div>${indHtml}`;
  };
  chart.subscribeCrosshairMove(p => { hovering = !!(p && p.time); renderLegend(p); });

  // ---------- WebSockets ----------
  const goodBase = { market: 0, public: 0 };
  // Opens a combined-stream socket, falling back to the next base URL if the first never delivers.
  const openWS = (kind, streams, onMsg, onState) => {
    let ws, dead = false, got = false, retry = 1000, timer;
    const connect = () => {
      if (dead) return;
      const bases = WS_BASES[kind];
      ws = new WebSocket(bases[goodBase[kind]] + streams.join('/'));
      got = false;
      timer = setTimeout(() => { if (!got) { goodBase[kind] = (goodBase[kind] + 1) % bases.length; ws.close(); } }, 6000);
      ws.onmessage = e => { if (!got) { got = true; retry = 1000; onState && onState(true); } const m = JSON.parse(e.data); onMsg(m.data || m, m.stream); };
      ws.onclose = () => { clearTimeout(timer); onState && onState(false); if (!dead) setTimeout(connect, (retry = Math.min(retry * 2, 15000))); };
      ws.onerror = () => ws.close();
    };
    connect();
    return { close: () => { dead = true; clearTimeout(timer); ws && ws.close(); } };
  };

  const setLive = ok => { const l = $('#live'); l.className = 'live ' + (ok ? 'ok' : 'bad'); l.querySelector('span').textContent = t(ok ? 'live' : 'offline'); };

  let symWS, depthWS;
  const connectSymbol = () => {
    symWS && symWS.close(); depthWS && depthWS.close();
    const s = cfg.sym.toLowerCase();
    symWS = openWS('market', [`${s}@kline_${cfg.tf}`, `${s}@aggTrade`, `${s}@markPrice@1s`], m => {
      if (m.e === 'kline') onKline(m.k);
      else if (m.e === 'aggTrade') onTrade(m);
      else if (m.e === 'markPriceUpdate') onMark(m);
    }, setLive);
    depthWS = openWS('public', [`${s}@depth20@100ms`], m => { if (m.e === 'depthUpdate' || m.b) onDepth(m); });
  };

  openWS('market', ['!miniTicker@arr', '!forceOrder@arr'], (m, stream) => {
    if (Array.isArray(m)) onMiniTickers(m);
    else if (m.e === 'forceOrder') onLiq(m.o);
  });

  // ---------- header: symbol / price ----------
  const setHeader = () => {
    const base = baseOf(cfg.sym);
    $('#sym-name').textContent = base;
    $('#sym-coin').textContent = base[0];
    $('#sym-coin').style.background = COIN_COLORS[base] || css('--acc');
    const tk = tickers.get(cfg.sym);
    if (tk) {
      $('#px-last').textContent = fmtP(tk.last);
      $('#px-chg').textContent = fmtPct(tk.pct);
      $('#px-chg').className = tk.pct >= 0 ? 'up' : 'down';
      document.title = `${fmtP(tk.last)} ${base} · ${t('title')}`;
    }
  };

  const tfLabel = tf => { const n = parseInt(tf, 10), u = tf.slice(-1); return n + (u === 'm' ? t('tfMin') : u === 'h' ? t('tfHour') : u === 'd' ? t('tfDay') : u === 'w' ? t('tfWeek') : 'M'); };
  const renderTfs = () => {
    const box = $('#tfs'); box.innerHTML = '';
    for (const tf of TFS) {
      const b = el('button', 'tb' + (tf === cfg.tf ? ' on' : ''), tfLabel(tf));
      b.type = 'button';
      b.onclick = () => setTf(tf);
      box.append(b);
    }
  };
  const syncUrl = () => { const u = new URL(location.href); u.searchParams.set('symbol', cfg.sym); u.searchParams.set('tf', cfg.tf); history.replaceState(null, '', u); };
  const setTf = (tf, range) => { cfg.tf = tf; save(); syncUrl(); renderTfs(); loadBars(range); connectSymbol(); };
  const setSymbol = sym => {
    if (sym === cfg.sym) return;
    cfg.sym = sym; save(); syncUrl(); setHeader();
    book = null; trades.length = 0; $('#trs').innerHTML = ''; $('#ob-ask').innerHTML = ''; $('#ob-bid').innerHTML = '';
    loadBars(); connectSymbol(); renderList(); if (cfg.pane === 'info') loadInfo();
  };

  // ---------- menus ----------
  const closeMenus = () => document.querySelectorAll('.menu').forEach(m => (m.hidden = true));
  const toggleMenu = (id, fill) => { const m = $(id), was = m.hidden; closeMenus(); if (was) { fill(m); m.hidden = false; } };
  document.addEventListener('click', e => { if (!e.target.closest('.dd')) closeMenus(); });

  $('#ctype-btn').onclick = () => toggleMenu('#ctype-menu', m => {
    m.innerHTML = '';
    for (const c of CTYPES) { const b = el('button', c === cfg.ctype ? 'on' : '', t(c)); b.onclick = () => { cfg.ctype = c; save(); $('#ctype-name').textContent = t(c); buildMain(); buildIndicators(); setAll(); closeMenus(); }; m.append(b); }
  });
  // Indicator picker dialog (grouped, searchable, with descriptions).
  const indDlg = $('#ind-dlg');
  const renderIndList = () => {
    const q = $('#ind-q').value.trim().toLowerCase();
    const box = $('#ind-list'); box.innerHTML = '';
    for (const g of ['gSig', 'gTrend', 'gOsc', 'gMkt']) {
      const items = Object.entries(INDS).filter(([k, d]) => d.group === g && (!q || (t(d.name) + ' ' + t(d.desc)).toLowerCase().includes(q)));
      if (!items.length) continue;
      box.append(el('div', 'ig-h', t(g)));
      for (const [k, d] of items) {
        const row = el('button', 'ig-r' + (cfg.inds[k] ? ' on' : ''), `<span><b>${t(d.name)}</b><small>${t(d.desc)}</small></span><i class="sw"></i>`);
        row.type = 'button';
        row.onclick = () => { cfg.inds[k] = !cfg.inds[k]; row.classList.toggle('on', cfg.inds[k]); save(); buildIndicators(); renderLegend(); };
        box.append(row);
      }
    }
  };
  $('#ind-btn').onclick = () => { closeMenus(); indDlg.hidden = false; $('#ind-q').value = ''; renderIndList(); $('#ind-q').focus(); };
  $('#ind-q').oninput = renderIndList;
  indDlg.onclick = e => { if (e.target === indDlg || e.target.closest('[data-close]')) indDlg.hidden = true; };
  $('#clk-btn').onclick = () => toggleMenu('#clk-menu', m => {
    m.innerHTML = '';
    for (const z of TZS) { const b = el('button', z === cfg.tz ? 'on' : '', z === 'local' ? Intl.DateTimeFormat().resolvedOptions().timeZone + ' (local)' : z); b.onclick = () => { cfg.tz = z; save(); closeMenus(); tickClock(); chart.applyOptions({}); chart.timeScale().applyOptions({}); setAll(); }; m.append(b); }
  });

  const tickClock = () => {
    $('#clk-t').textContent = new Date().toLocaleTimeString('en-GB', { hour12: false, ...tzOpt() });
    $('#clk-z').textContent = cfg.tz === 'local' ? '' : cfg.tz === 'UTC' ? 'UTC' : cfg.tz.split('/')[1].replace('_', ' ');
  };
  setInterval(tickClock, 1000);

  $('#theme-btn').onclick = () => {
    const lt = document.documentElement.classList.toggle('lt');
    try { localStorage.setItem('k100.theme', lt ? 'light' : 'dark'); } catch (e) {}
    themeChart(); buildMain(); buildIndicators(); setAll();
  };
  $('#full-btn').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}));
  $('#shot-btn').onclick = () => {
    const c = chart.takeScreenshot();
    const a = document.createElement('a');
    a.download = `${cfg.sym}_${cfg.tf}_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`;
    a.href = c.toDataURL('image/png'); a.click();
    toast(t('saved'));
  };

  const setScale = mode => {
    cfg.scale = cfg.scale === mode ? 0 : mode; save();
    mainSeries.priceScale().applyOptions({ mode: cfg.scale });
    $('#sc-pct').classList.toggle('on', cfg.scale === 2);
    $('#sc-log').classList.toggle('on', cfg.scale === 1);
  };
  $('#sc-pct').onclick = () => setScale(2);
  $('#sc-log').onclick = () => setScale(1);

  const rbox = $('#ranges');
  for (const r of RANGES) { const b = el('button', 'tb', t(r[1])); b.type = 'button'; b.onclick = () => setTf(r[2], r); rbox.append(b); }

  document.querySelectorAll('.lang-sw button').forEach(b => { b.classList.toggle('on', b.dataset.l === window.I18N.lang); b.onclick = () => window.I18N.setLang(b.dataset.l); });

  // ---------- right panel ----------
  const PANES = [
    ['watch', '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M4 5h12M4 10h12M4 15h12" stroke="currentColor" stroke-width="1.6"/></svg>', 'watchlist'],
    ['book', '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M4 4h7M4 7h10M4 10h5M4 13h12M4 16h8" stroke="currentColor" stroke-width="1.6"/></svg>', 'orderbook'],
    ['liq', '<svg viewBox="0 0 20 20" width="18" height="18"><path d="M10 2c3 4 5 6.5 5 9a5 5 0 01-10 0c0-2.5 2-5 5-9z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>', 'liquidations'],
    ['info', '<svg viewBox="0 0 20 20" width="18" height="18"><circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 9v5M10 6v.5" stroke="currentColor" stroke-width="1.8"/></svg>', 'marketInfo'],
  ];
  const showPane = id => {
    const right = $('#right');
    if (window.innerWidth <= 760 && cfg.pane === id && right.classList.contains('mob')) { right.classList.remove('mob'); return; }
    cfg.pane = id; save();
    right.classList.add('mob');
    PANES.forEach(([p]) => { $('#p-' + p).hidden = p !== id; });
    $('#rbar').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.p === id));
    if (id === 'info') loadInfo();
  };
  for (const [id, svg, key] of PANES) { const b = el('button', '', svg); b.dataset.p = id; b.title = t(key); b.onclick = () => showPane(id); $('#rbar').append(b); }

  // resizer
  document.documentElement.style.setProperty('--right-w', cfg.rightW + 'px');
  const rsz = $('#rsz');
  rsz.addEventListener('pointerdown', e => {
    rsz.setPointerCapture(e.pointerId); rsz.classList.add('drag');
    const x0 = e.clientX, w0 = cfg.rightW;
    const mv = ev => { cfg.rightW = Math.max(260, Math.min(640, w0 - (ev.clientX - x0))); document.documentElement.style.setProperty('--right-w', cfg.rightW + 'px'); };
    const up = () => { rsz.classList.remove('drag'); rsz.removeEventListener('pointermove', mv); rsz.removeEventListener('pointerup', up); save(); };
    rsz.addEventListener('pointermove', mv); rsz.addEventListener('pointerup', up);
  });
  rsz.ondblclick = () => { cfg.rightW = 340; document.documentElement.style.setProperty('--right-w', '340px'); save(); };

  // ---------- watchlist ----------
  const CATS = ['all', 'fav', 'majors', 'gainers', 'losers'];
  const rows = new Map();
  const renderCats = () => {
    const box = $('#ls-sub'); box.innerHTML = '';
    for (const c of CATS) { const b = el('button', c === cfg.wlCat ? 'on' : '', t(c)); b.onclick = () => { cfg.wlCat = c; save(); renderCats(); renderList(); }; box.append(b); }
  };
  const listSymbols = () => {
    const q = $('#wl-q').value.trim().toUpperCase();
    let arr = [...tickers.keys()].filter(s => symInfo.has(s));
    if (q) arr = arr.filter(s => s.includes(q));
    if (cfg.wlCat === 'fav') arr = arr.filter(s => cfg.favs.includes(s));
    if (cfg.wlCat === 'majors') arr = MAJORS.filter(s => arr.includes(s));
    const [k, dir] = cfg.wlCat === 'gainers' ? ['pct', -1] : cfg.wlCat === 'losers' ? ['pct', 1] : cfg.wlSort;
    if (cfg.wlCat !== 'majors') arr.sort((a, b) => { const A = tickers.get(a), B = tickers.get(b); return k === 'name' ? dir * a.localeCompare(b) : dir * (A[k] - B[k]); });
    if (cfg.wlCat === 'gainers' || cfg.wlCat === 'losers') arr = arr.slice(0, 40);
    return arr;
  };
  const fillRow = (tr, s, flash) => {
    const tk = tickers.get(s);
    const c = tr.children;
    const prev = tr._last;
    c[1].textContent = fmtP(tk.last, s);
    c[2].textContent = fmtPct(tk.pct); c[2].className = tk.pct >= 0 ? 'up' : 'down';
    c[3].textContent = fmtUsd(tk.vol);
    if (flash && prev != null && prev !== tk.last) { c[1].classList.remove('flash-up', 'flash-dn'); void c[1].offsetWidth; c[1].classList.add(tk.last > prev ? 'flash-up' : 'flash-dn'); }
    tr._last = tk.last;
  };
  const renderList = () => {
    const tb = $('#wl'); tb.innerHTML = ''; rows.clear();
    const arr = listSymbols();
    $('#ls-n').textContent = arr.length;
    const frag = document.createDocumentFragment();
    for (const s of arr) {
      const tr = el('tr', s === cfg.sym ? 'on' : '');
      const fav = cfg.favs.includes(s);
      tr.innerHTML = `<td><span class="star${fav ? ' on' : ''}">★</span>${baseOf(s)}</td><td></td><td></td><td></td>`;
      tr.querySelector('.star').onclick = e => { e.stopPropagation(); cfg.favs = fav ? cfg.favs.filter(x => x !== s) : [...cfg.favs, s]; save(); renderList(); };
      tr.onclick = () => setSymbol(s);
      fillRow(tr, s, false);
      rows.set(s, tr); frag.append(tr);
    }
    tb.append(frag);
    document.querySelectorAll('.wl th').forEach(th => { th.classList.remove('asc', 'desc'); if (th.dataset.k === cfg.wlSort[0]) th.classList.add(cfg.wlSort[1] > 0 ? 'asc' : 'desc'); });
  };
  document.querySelectorAll('.wl th').forEach(th => (th.onclick = () => { const k = th.dataset.k; cfg.wlSort = [k, cfg.wlSort[0] === k ? -cfg.wlSort[1] : k === 'name' ? 1 : -1]; if (['gainers', 'losers'].includes(cfg.wlCat)) cfg.wlCat = 'all'; save(); renderCats(); renderList(); }));
  $('#wl-q').oninput = renderList;

  let lastResort = 0;
  const onMiniTickers = arr => {
    for (const m of arr) {
      if (!symInfo.has(m.s)) continue;
      const o = +m.o, c = +m.c;
      tickers.set(m.s, { last: c, open: o, high: +m.h, low: +m.l, pct: o ? (c - o) / o * 100 : 0, vol: +m.q });
      const tr = rows.get(m.s); if (tr) fillRow(tr, m.s, true);
    }
    setHeader();
    if (Date.now() - lastResort > 5000 && cfg.wlSort[0] !== 'name' && !$('#wl-q').matches(':focus')) { lastResort = Date.now(); renderList(); }
  };

  // ---------- order book & trades ----------
  let book = null;
  let bookRaf = false;
  const onDepth = m => { book = m; if (!bookRaf && cfg.pane === 'book') { bookRaf = true; requestAnimationFrame(renderBook); } };
  const renderBook = () => {
    bookRaf = false;
    if (!book) return;
    const n = Math.max(5, Math.min(20, Math.floor(($('#ob-bid').clientHeight || 200) / 18)));
    const asks = book.a.slice(0, n).map(([p, q]) => [+p, +q]);
    const bids = book.b.slice(0, n).map(([p, q]) => [+p, +q]);
    let ca = 0, cb = 0;
    const askC = asks.map(([p, q]) => (ca += q)), bidC = bids.map(([p, q]) => (cb += q));
    const max = Math.max(ca, cb) || 1;
    const row = (p, q, cum) => `<div class="ob-r"><i style="width:${(cum / max * 100).toFixed(1)}%"></i><span>${fmtP(p)}</span><span>${fmtQ(q)}</span><span>${fmtQ(cum)}</span></div>`;
    $('#ob-ask').innerHTML = asks.map((a, i) => row(a[0], a[1], askC[i])).reverse().join('');
    $('#ob-bid').innerHTML = bids.map((b, i) => row(b[0], b[1], bidC[i])).join('');
    if (asks.length && bids.length) {
      const sp = asks[0][0] - bids[0][0];
      $('#ob-spread').textContent = `spread ${fmtP(sp)} (${(sp / bids[0][0] * 100).toFixed(3)}%)`;
    }
  };

  const trades = [];
  let lastTradePx = null;
  const onTrade = m => {
    const p = +m.p, q = +m.q, sell = m.m;
    trades.unshift({ p, q, sell, T: m.T });
    if (trades.length > 60) trades.pop();
    const up = lastTradePx == null || p >= lastTradePx; lastTradePx = p;
    $('#ob-last').textContent = fmtP(p); $('#ob-last').className = up ? 'up' : 'down';
    if (cfg.pane !== 'book') return;
    const r = el('div', 'ob-r ' + (sell ? 's' : 'b') + (p * q >= 100000 ? ' big' : ''), `<span>${fmtP(p)}</span><span>${fmtQ(q)}</span><span>${fmtTime(m.T)}</span>`);
    const box = $('#trs'); box.prepend(r);
    while (box.children.length > 60) box.lastChild.remove();
  };

  // ---------- liquidations ----------
  const liqs = []; let liqTot = 0, liqL = 0, liqS = 0;
  const onLiq = o => {
    const usd = +o.ap * +o.z, longLiq = o.S === 'SELL';
    liqTot += usd; if (longLiq) liqL += usd; else liqS += usd;
    liqs.unshift({ s: o.s, p: +o.ap, usd, longLiq, T: o.T });
    if (liqs.length > 150) liqs.pop();
    $('#lf-tot').textContent = fmtUsd(liqTot);
    $('#lf-ls').innerHTML = `<span class="down">${t('longLiq')} ${fmtUsd(liqL)}</span> · <span class="up">${t('shortLiq')} ${fmtUsd(liqS)}</span>`;
    const list = $('#liq-list');
    if (list.querySelector('.empty')) list.innerHTML = '';
    const r = el('div', 'lq-r new ' + (longLiq ? 'L' : 'S') + (usd >= 100000 ? ' big' : ''), `<span>${longLiq ? '▼' : '▲'} ${o.s.replace(/USDT$/, '')}</span><span>${fmtP(+o.ap, o.s)}</span><span>${fmtUsd(usd)}</span><span>${fmtTime(o.T)}</span>`);
    r.onclick = () => symInfo.has(o.s) && setSymbol(o.s);
    list.prepend(r);
    while (list.children.length > 150) list.lastChild.remove();
  };

  // ---------- market info ----------
  let infoTimer;
  let markData = null;
  const onMark = m => { markData = m; if (cfg.pane === 'info') renderInfo(); if (sigRes) renderScore(); };
  let infoCache = {};
  const loadInfo = async () => {
    clearTimeout(infoTimer);
    if (cfg.pane !== 'info') return;
    const sym = cfg.sym;
    try {
      const [pi, oi] = await Promise.all([getJSON(`${REST}/fapi/v1/premiumIndex?symbol=${sym}`), getJSON(`${REST}/fapi/v1/openInterest?symbol=${sym}`)]);
      if (sym !== cfg.sym) return;
      infoCache = { pi, oi: +oi.openInterest };
      renderInfo();
    } catch (e) { $('#info-body').innerHTML = `<div class="empty">${t('loadFail')}</div>`; }
    infoTimer = setTimeout(loadInfo, 15000);
  };
  const renderInfo = () => {
    const pi = infoCache.pi || {}, tk = tickers.get(cfg.sym) || {};
    const mark = markData && markData.s === cfg.sym ? markData : null;
    const mp = mark ? +mark.p : +pi.markPrice, ip = mark ? +mark.i : +pi.indexPrice;
    const fr = mark ? +mark.r : +pi.lastFundingRate, nf = mark ? +mark.T : +pi.nextFundingTime;
    const left = Math.max(0, nf - Date.now()), hh = String(Math.floor(left / 3.6e6)).padStart(2, '0'), mm = String(Math.floor(left / 6e4) % 60).padStart(2, '0'), ss = String(Math.floor(left / 1e3) % 60).padStart(2, '0');
    const kv = [
      [t('markPrice'), fmtP(mp)], [t('indexPrice'), fmtP(ip)],
      [t('funding'), `<span class="${fr >= 0 ? 'up' : 'down'}">${isNaN(fr) ? '-' : (fr * 100).toFixed(4) + '%'}</span>`], [t('nextFunding'), isNaN(nf) ? '-' : `${hh}:${mm}:${ss}`],
      [t('oi'), infoCache.oi ? `${fmtQ(infoCache.oi)} ${baseOf(cfg.sym)} · ${fmtUsd(infoCache.oi * (mp || tk.last || 0))}` : '-'],
      [t('high24'), fmtP(tk.high)], [t('low24'), fmtP(tk.low)], [t('vol24'), tk.vol ? fmtUsd(tk.vol) : '-'],
    ];
    $('#info-body').innerHTML = `<div class="kv">${kv.map(([k, v]) => `<span>${k}</span><b>${v}</b>`).join('')}</div>`;
  };

  // ---------- symbol search dialog ----------
  const dlg = $('#sym-dlg');
  let sel = 0;
  const renderSym = () => {
    const q = $('#sym-q').value.trim().toUpperCase();
    let arr = [...symInfo.keys()].filter(s => !q || s.includes(q));
    arr.sort((a, b) => { const sa = baseOf(a) === q ? -1 : 0, sb = baseOf(b) === q ? -1 : 0; return sa - sb || ((tickers.get(b) || {}).vol || 0) - ((tickers.get(a) || {}).vol || 0); });
    arr = arr.slice(0, 80);
    sel = Math.min(sel, Math.max(0, arr.length - 1));
    const box = $('#sym-list'); box.innerHTML = '';
    arr.forEach((s, i) => {
      const tk = tickers.get(s) || {};
      const b = el('button', i === sel ? 'sel' : '', `<span><b>${baseOf(s)}</b> <small style="color:var(--muted)">USDT Perp</small></span><span class="num">${fmtP(tk.last, s)}</span><span class="num ${tk.pct >= 0 ? 'up' : 'down'}">${tk.pct != null ? fmtPct(tk.pct) : ''}</span>`);
      b.dataset.s = s;
      b.onclick = () => { closeDlg(); setSymbol(s); };
      box.append(b);
    });
  };
  const openDlg = (prefill = '') => { dlg.hidden = false; $('#sym-q').value = prefill; sel = 0; renderSym(); $('#sym-q').focus(); };
  const closeDlg = () => { dlg.hidden = true; };
  $('#sym-btn').onclick = () => openDlg();
  dlg.onclick = e => { if (e.target === dlg || e.target.closest('[data-close]')) closeDlg(); };
  $('#sym-q').oninput = () => { sel = 0; renderSym(); };
  $('#sym-q').onkeydown = e => {
    const items = $('#sym-list').children;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, Math.min(items.length - 1, sel + (e.key === 'ArrowDown' ? 1 : -1))); [...items].forEach((b, i) => b.classList.toggle('sel', i === sel)); items[sel] && items[sel].scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter' && items[sel]) { closeDlg(); setSymbol(items[sel].dataset.s); }
    else if (e.key === 'Escape') closeDlg();
  };
  // Typing a letter anywhere opens symbol search (like desktop terminals).
  document.addEventListener('keydown', e => {
    if (e.target.matches('input, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { closeMenus(); closeDlg(); indDlg.hidden = true; return; }
    if (/^[a-zA-Z]$/.test(e.key) && dlg.hidden && indDlg.hidden) { e.preventDefault(); openDlg(e.key.toUpperCase()); }
  });

  // ---------- boot ----------
  const hideSplash = () => $('#splash').classList.add('out');
  const boot = async () => {
    window.I18N.apply();
    $('#ctype-name').textContent = t(cfg.ctype);
    $('#sc-pct').classList.toggle('on', cfg.scale === 2);
    $('#sc-log').classList.toggle('on', cfg.scale === 1);
    themeChart(); renderTfs(); renderCats(); tickClock(); showPane(cfg.pane);
    if (window.innerWidth <= 760) $('#right').classList.remove('mob');
    syncUrl();
    try {
      const [ex, tk] = await Promise.all([getJSON(`${REST}/fapi/v1/exchangeInfo`), getJSON(`${REST}/fapi/v1/ticker/24hr`)]);
      for (const s of ex.symbols) {
        if (s.status !== 'TRADING' || s.contractType !== 'PERPETUAL' || s.quoteAsset !== 'USDT') continue;
        const pf = (s.filters || []).find(f => f.filterType === 'PRICE_FILTER');
        const tick = pf ? +pf.tickSize : Math.pow(10, -s.pricePrecision);
        const prec = Math.max(0, Math.round(-Math.log10(tick)));
        symInfo.set(s.symbol, { base: s.baseAsset, tick, prec });
      }
      for (const x of tk) if (symInfo.has(x.symbol)) tickers.set(x.symbol, { last: +x.lastPrice, open: +x.openPrice, high: +x.highPrice, low: +x.lowPrice, pct: +x.priceChangePercent, vol: +x.quoteVolume });
      if (!symInfo.has(cfg.sym)) cfg.sym = 'BTCUSDT';
    } catch (e) { console.error(e); toast(t('loadFail')); }
    setHeader(); renderList();
    loadBars(); connectSymbol();
    setInterval(() => { if (cfg.pane === 'info') renderInfo(); }, 1000);
  };
  boot();
})();
