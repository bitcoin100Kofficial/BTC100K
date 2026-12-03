// Indicator math. Input: array of {time, open, high, low, close, volume}.
// Output: arrays of {time, value} (whitespace points are omitted).
(() => {
  const sma = (bars, n, src = 'close') => {
    const out = []; let s = 0;
    for (let i = 0; i < bars.length; i++) {
      s += bars[i][src];
      if (i >= n) s -= bars[i - n][src];
      if (i >= n - 1) out.push({ time: bars[i].time, value: s / n });
    }
    return out;
  };

  const ema = (bars, n, src = 'close') => {
    const out = []; const k = 2 / (n + 1); let e = null, s = 0;
    for (let i = 0; i < bars.length; i++) {
      const v = bars[i][src];
      if (i < n) { s += v; if (i === n - 1) { e = s / n; out.push({ time: bars[i].time, value: e }); } continue; }
      e = v * k + e * (1 - k);
      out.push({ time: bars[i].time, value: e });
    }
    return out;
  };

  const bb = (bars, n = 20, mult = 2) => {
    const mid = [], up = [], lo = [];
    for (let i = n - 1; i < bars.length; i++) {
      let s = 0; for (let j = i - n + 1; j <= i; j++) s += bars[j].close;
      const m = s / n;
      let v = 0; for (let j = i - n + 1; j <= i; j++) v += (bars[j].close - m) ** 2;
      const sd = Math.sqrt(v / n), t = bars[i].time;
      mid.push({ time: t, value: m }); up.push({ time: t, value: m + mult * sd }); lo.push({ time: t, value: m - mult * sd });
    }
    return { mid, up, lo };
  };

  const rsi = (bars, n = 14) => {
    const out = []; let g = 0, l = 0;
    for (let i = 1; i < bars.length; i++) {
      const d = bars[i].close - bars[i - 1].close;
      const up = Math.max(d, 0), dn = Math.max(-d, 0);
      if (i <= n) { g += up; l += dn; if (i === n) { g /= n; l /= n; out.push({ time: bars[i].time, value: l === 0 ? 100 : 100 - 100 / (1 + g / l) }); } continue; }
      g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n;
      out.push({ time: bars[i].time, value: l === 0 ? 100 : 100 - 100 / (1 + g / l) });
    }
    return out;
  };

  const macd = (bars, f = 12, s = 26, sig = 9) => {
    const ef = ema(bars, f), es = ema(bars, s);
    const mf = new Map(ef.map(p => [p.time, p.value]));
    const line = es.map(p => ({ time: p.time, value: mf.get(p.time) - p.value }));
    const sigl = ema(line.map(p => ({ time: p.time, close: p.value })), sig);
    const ms = new Map(sigl.map(p => [p.time, p.value]));
    const hist = line.filter(p => ms.has(p.time)).map(p => ({ time: p.time, value: p.value - ms.get(p.time) }));
    return { line, signal: sigl, hist };
  };

  // Session VWAP that resets every UTC day.
  const vwap = bars => {
    const out = []; let day = -1, pv = 0, v = 0;
    for (const b of bars) {
      const d = Math.floor(b.time / 86400);
      if (d !== day) { day = d; pv = 0; v = 0; }
      const tp = (b.high + b.low + b.close) / 3; pv += tp * b.volume; v += b.volume;
      if (v > 0) out.push({ time: b.time, value: pv / v });
    }
    return out;
  };

  const heikin = bars => {
    const out = []; let po, pc;
    for (const b of bars) {
      const c = (b.open + b.high + b.low + b.close) / 4;
      const o = po === undefined ? (b.open + b.close) / 2 : (po + pc) / 2;
      out.push({ time: b.time, open: o, high: Math.max(b.high, o, c), low: Math.min(b.low, o, c), close: c, volume: b.volume });
      po = o; pc = c;
    }
    return out;
  };

  // Wilder ATR, returned as a plain array aligned with bars (null until warm).
  const atr = (bars, n = 14) => {
    const out = new Array(bars.length).fill(null); let a = null, s = 0;
    for (let i = 0; i < bars.length; i++) {
      const b = bars[i], pc = i ? bars[i - 1].close : b.close;
      const tr = Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc));
      if (i < n) { s += tr; if (i === n - 1) a = s / n; } else a = (a * (n - 1) + tr) / n;
      out[i] = a;
    }
    return out;
  };

  // Ichimoku. Leading spans are shifted `disp` bars into the future using tfSec.
  const ichimoku = (bars, tfSec, conv = 9, base = 26, spanB = 52, disp = 26) => {
    const mid = (i, n) => { if (i < n - 1) return null; let h = -Infinity, l = Infinity; for (let j = i - n + 1; j <= i; j++) { h = Math.max(h, bars[j].high); l = Math.min(l, bars[j].low); } return (h + l) / 2; };
    const tenkan = [], kijun = [], a = [], b = [], lag = [];
    const L = bars.length;
    for (let i = 0; i < L; i++) {
      const t = bars[i].time, c = mid(i, conv), k = mid(i, base), sb = mid(i, spanB);
      if (c != null) tenkan.push({ time: t, value: c });
      if (k != null) kijun.push({ time: t, value: k });
      const ft = i + disp < L ? bars[i + disp].time : bars[L - 1].time + (i + disp - L + 1) * tfSec;
      if (c != null && k != null) a.push({ time: ft, value: (c + k) / 2 });
      if (sb != null) b.push({ time: ft, value: sb });
      if (i - disp + 1 >= 0) lag.push({ time: bars[i - disp + 1].time, value: bars[i].close });
    }
    return { tenkan, kijun, a, b, lag };
  };

  // ZigZag: a reversal is confirmed when price moves `mult` x ATR (min minPct %) against the running extreme.
  const zigzag = (bars, mult = 3, minPct = 0.5) => {
    if (bars.length < 20) return [];
    const A = atr(bars, 14);
    const piv = [];
    let dir = 0, ext = bars[0], extI = 0;
    for (let i = 1; i < bars.length; i++) {
      const b = bars[i], th = Math.max((A[i] || 0) * mult, b.close * minPct / 100);
      if (dir >= 0) {
        if (b.high >= ext.high) { ext = b; extI = i; }
        else if (ext.high - b.low > th) { piv.push({ i: extI, time: ext.time, value: ext.high, hi: true }); dir = -1; ext = b; extI = i; continue; }
      }
      if (dir <= 0) {
        if (b.low <= ext.low) { ext = b; extI = i; }
        else if (b.high - ext.low > th) { piv.push({ i: extI, time: ext.time, value: ext.low, hi: false }); dir = 1; ext = b; extI = i; }
      }
    }
    // Unconfirmed last leg to the running extreme.
    if (piv.length) piv.push({ i: extI, time: ext.time, value: dir > 0 ? ext.high : ext.low, hi: dir > 0, live: true });
    return piv.filter((p, k) => k === 0 || p.time > piv[k - 1].time);
  };

  const stoch = (bars, n = 14, smooth = 1, d = 3) => {
    const raw = [];
    for (let i = n - 1; i < bars.length; i++) {
      let h = -Infinity, l = Infinity;
      for (let j = i - n + 1; j <= i; j++) { h = Math.max(h, bars[j].high); l = Math.min(l, bars[j].low); }
      raw.push({ time: bars[i].time, close: h === l ? 50 : (bars[i].close - l) / (h - l) * 100 });
    }
    const k = smooth > 1 ? sma(raw, smooth) : raw.map(p => ({ time: p.time, value: p.close }));
    const dl = sma(k.map(p => ({ time: p.time, close: p.value })), d);
    return { k, d: dl };
  };

  // Supertrend: returns per-bar {time, value, up} once ATR is warm.
  const supertrend = (bars, n = 10, mult = 3) => {
    const A = atr(bars, n), out = [];
    let fu = null, fl = null, up = true;
    for (let i = 0; i < bars.length; i++) {
      if (A[i] == null) continue;
      const b = bars[i], hl2 = (b.high + b.low) / 2;
      const bu = hl2 + mult * A[i], bl = hl2 - mult * A[i];
      const pc = i ? bars[i - 1].close : b.close;
      fu = fu == null || bu < fu || pc > fu ? bu : fu;
      fl = fl == null || bl > fl || pc < fl ? bl : fl;
      if (up && b.close < fl) up = false; else if (!up && b.close > fu) up = true;
      out.push({ time: b.time, value: up ? fl : fu, up });
    }
    return out;
  };

  // Cumulative volume delta from taker-buy volume (Binance kline field 9).
  const cvd = bars => { let c = 0; return bars.map(b => ({ time: b.time, value: (c += 2 * (b.tb || 0) - b.volume) })); };

  window.IND = { sma, ema, bb, rsi, macd, vwap, heikin, atr, ichimoku, zigzag, stoch, supertrend, cvd };
})();
