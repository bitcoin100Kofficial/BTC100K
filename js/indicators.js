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

  window.IND = { sma, ema, bb, rsi, macd, vwap, heikin };
})();
