// BTC100K Signal — multi-timeframe trend ribbon, long/short dots, ⚡ bottom / ▼ top reversals, scorecard.
// Original algorithm (not a copy of any third-party indicator):
//  - Ribbon layers = EMA(20) of 1m, 3m, 5m, 15m, 1h, 4h emulated on the current timeframe by scaling the EMA
//    length (EMA 20 on a 4x-longer timeframe ≈ EMA 80 here). Layers faster than the chart timeframe are skipped.
//  - Band = min..max of layers, center = their average. Trend is up when the fastest layer is above the slowest
//    and price is above the center, down when the opposite, otherwise neutral.
//  - Long/short dot: the confirmed trend switches to up/down.
//  - ⚡ bottom reversal: low pierces the lower Bollinger band while RSI is oversold, then the bar closes back
//    above the band and above the previous close. ▼ top reversal is the mirror image.
(() => {
  const I = () => window.IND;
  const LAYER_SEC = [60, 180, 300, 900, 3600, 14400];
  const BASE_LEN = 20;

  const emaArr = (vals, n) => {
    const out = new Array(vals.length).fill(null); const k = 2 / (n + 1); let e = null, s = 0;
    for (let i = 0; i < vals.length; i++) {
      if (i < n) { s += vals[i]; if (i === n - 1) { e = s / n; out[i] = e; } continue; }
      e = vals[i] * k + e * (1 - k); out[i] = e;
    }
    return out;
  };

  const compute = (bars, tfSec, opts = {}) => {
    const n = bars.length;
    const closes = bars.map(b => b.close);
    // Pick layers: those at or above the chart timeframe. Always keep at least 3 layers.
    let mults = LAYER_SEC.map(s => s / tfSec).filter(m => m >= 1);
    if (mults.length < 3) mults = [1, 2, 4];
    const lens = [...new Set(mults.map(m => Math.min(Math.round(BASE_LEN * m), Math.max(BASE_LEN, Math.floor(n / 2)))))];
    const layers = lens.map(L => emaArr(closes, L));

    const ribbon = new Array(n).fill(null);
    const trend = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      const v = layers.map(l => l[i]);
      if (v.some(x => x == null)) continue;
      const lo = Math.min(...v), hi = Math.max(...v), mid = v.reduce((a, b) => a + b, 0) / v.length;
      const fast = v[0], slow = v[v.length - 1], c = closes[i];
      const tr = fast > slow && c > mid ? 1 : fast < slow && c < mid ? -1 : 0;
      trend[i] = tr;
      ribbon[i] = { lo, hi, mid, fast, tr };
    }

    // Bollinger + RSI arrays aligned with bars.
    const bb = I().bb(bars, 20, 2);
    const off = n - bb.up.length;
    const rsiA = I().rsi(bars, 14);
    const rOff = n - rsiA.length;
    const up = i => (i - off >= 0 ? bb.up[i - off].value : null);
    const lo = i => (i - off >= 0 ? bb.lo[i - off].value : null);
    const rsi = i => (i - rOff >= 0 ? rsiA[i - rOff].value : null);

    const marks = [];
    const cool = { bolt: -99, top: -99 };
    let confirmed = 0;
    for (let i = 1; i < n; i++) {
      const live = i === n - 1; // the forming bar can still change
      // Trend switch dots (need the trend to hold vs. the last confirmed state).
      if (trend[i] !== 0 && trend[i] !== confirmed) {
        marks.push({ i, kind: trend[i] > 0 ? 'long' : 'short', live });
        if (!live) confirmed = trend[i];
      }
      const b = bars[i], p = bars[i - 1];
      const L0 = lo(i), L1 = lo(i - 1), U0 = up(i), U1 = up(i - 1), r0 = rsi(i), r1 = rsi(i - 1);
      if (L0 == null || r0 == null || r1 == null) continue;
      const pierceLo = b.low < L0 || p.low < L1;
      const pierceHi = b.high > U0 || p.high > U1;
      if (pierceLo && Math.min(r0, r1) < 32 && b.close > L0 && b.close > p.close && b.close > b.open && i - cool.bolt > 8) {
        marks.push({ i, kind: 'bolt', live }); if (!live) cool.bolt = i;
      }
      if (pierceHi && Math.max(r0, r1) > 68 && b.close < U0 && b.close < p.close && b.close < b.open && i - cool.top > 8) {
        marks.push({ i, kind: 'top', live }); if (!live) cool.top = i;
      }
    }

    // Scorecard: a signal "hits" if price N bars later moved in its direction.
    const evalBars = Math.max(3, Math.round((opts.evalHours || 24) * 3600 / tfSec));
    const score = {};
    for (const k of ['long', 'short', 'bolt', 'top']) score[k] = { n: 0, hit: 0 };
    for (const m of marks) {
      if (m.live || m.i + evalBars >= n) continue;
      const s = score[m.kind], bull = m.kind === 'long' || m.kind === 'bolt';
      s.n++;
      if (bull ? closes[m.i + evalBars] > closes[m.i] : closes[m.i + evalBars] < closes[m.i]) s.hit++;
    }
    return { ribbon, trend: trend[n - 1] || 0, marks, score, evalBars };
  };

  // ---------- Lightweight Charts series primitive that paints the ribbon and signal glyphs ----------
  const rgba = (hex, a) => { const h = hex.replace('#', ''); const v = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16); return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${a})`; };

  const drawBolt = (ctx, x, y, s) => {
    ctx.beginPath();
    ctx.moveTo(x + s * 0.15, y - s * 0.5); ctx.lineTo(x - s * 0.3, y + s * 0.05); ctx.lineTo(x - s * 0.02, y + s * 0.05);
    ctx.lineTo(x - s * 0.15, y + s * 0.5); ctx.lineTo(x + s * 0.3, y - s * 0.08); ctx.lineTo(x + s * 0.02, y - s * 0.08);
    ctx.closePath(); ctx.fill();
  };
  const drawTri = (ctx, x, y, s, down) => {
    ctx.beginPath();
    if (down) { ctx.moveTo(x - s / 2, y - s * 0.4); ctx.lineTo(x + s / 2, y - s * 0.4); ctx.lineTo(x, y + s * 0.45); }
    else { ctx.moveTo(x - s / 2, y + s * 0.4); ctx.lineTo(x + s / 2, y + s * 0.4); ctx.lineTo(x, y - s * 0.45); }
    ctx.closePath(); ctx.fill();
  };

  class Overlay {
    constructor(colors) { this.colors = colors; this.res = null; this.bars = []; this._ribbon = this._mk('bottom', 'ribbon'); this._glyph = this._mk('top', 'glyph'); }
    _mk(z, what) { const self = this; return { zOrder: () => z, renderer: () => ({ draw: t => self._draw(t, what) }) }; }
    attached({ chart, series, requestUpdate }) { this.chart = chart; this.series = series; this.req = requestUpdate; }
    detached() { this.chart = this.series = null; }
    paneViews() { return [this._ribbon, this._glyph]; }
    updateAllViews() {}
    setData(bars, res) { this.bars = bars; this.res = res; this.req && this.req(); }

    _draw(target, what) {
      if (!this.res || !this.chart) return;
      const ts = this.chart.timeScale(), vr = ts.getVisibleLogicalRange();
      if (!vr) return;
      const C = this.colors(), rib = this.res.ribbon, S = this.series;
      const from = Math.max(0, Math.floor(vr.from) - 1), to = Math.min(rib.length - 1, Math.ceil(vr.to) + 1);
      const X = i => ts.logicalToCoordinate(i), Y = v => S.priceToCoordinate(v);
      const trC = tr => (tr > 0 ? C.up : tr < 0 ? C.dn : C.neu);
      target.useMediaCoordinateSpace(({ context: ctx }) => {
        if (what === 'ribbon') {
          // Band: one quad per bar segment, colored by trend.
          for (let i = from; i < to; i++) {
            const a = rib[i], b = rib[i + 1];
            if (!a || !b) continue;
            const x0 = X(i), x1 = X(i + 1);
            ctx.fillStyle = rgba(trC(b.tr), 0.16);
            ctx.beginPath(); ctx.moveTo(x0, Y(a.hi)); ctx.lineTo(x1, Y(b.hi)); ctx.lineTo(x1, Y(b.lo)); ctx.lineTo(x0, Y(a.lo)); ctx.closePath(); ctx.fill();
          }
          // Center line (thick, colored) and fastest layer (thin, yellow).
          ctx.lineCap = 'round';
          for (let i = from; i < to; i++) {
            const a = rib[i], b = rib[i + 1];
            if (!a || !b) continue;
            ctx.strokeStyle = rgba(trC(b.tr), 0.9); ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.moveTo(X(i), Y(a.mid)); ctx.lineTo(X(i + 1), Y(b.mid)); ctx.stroke();
          }
          ctx.strokeStyle = rgba(C.fast, 0.85); ctx.lineWidth = 1;
          ctx.beginPath(); let started = false;
          for (let i = from; i <= to; i++) { const a = rib[i]; if (!a) { started = false; continue; } const x = X(i), y = Y(a.fast); if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y); }
          ctx.stroke();
          return;
        }
        // Glyphs.
        const sp = ts.options().barSpacing;
        const size = Math.max(9, Math.min(20, sp * 1.6));
        const stack = new Map();
        const pulse = 0.55 + 0.45 * Math.sin(performance.now() / 300);
        for (const m of this.res.marks) {
          if (m.i < from || m.i > to) continue;
          const bar = this.bars[m.i]; if (!bar) continue;
          const above = m.kind === 'short' || m.kind === 'top';
          const key = m.i + (above ? 'a' : 'b');
          const k = stack.get(key) || 0; stack.set(key, k + 1);
          const x = X(m.i), gap = 8 + k * (size + 3);
          const y = above ? Y(bar.high) - gap - size / 2 : Y(bar.low) + gap + size / 2;
          const col = m.kind === 'long' ? C.long : m.kind === 'short' ? C.short : m.kind === 'bolt' ? C.bolt : C.top;
          ctx.save();
          ctx.globalAlpha = m.live ? pulse : 1;
          if (m.kind === 'bolt' || m.kind === 'top') { ctx.shadowColor = col; ctx.shadowBlur = 10; }
          ctx.fillStyle = col;
          if (m.kind === 'long' || m.kind === 'short') {
            const r = Math.max(3.5, size * 0.3);
            ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
            ctx.lineWidth = 1.5; ctx.strokeStyle = rgba(col, 0.35); ctx.beginPath(); ctx.arc(x, y, r + 3, 0, Math.PI * 2); ctx.stroke();
          } else if (m.kind === 'bolt') drawBolt(ctx, x, y, size);
          else drawTri(ctx, x, y, size * 0.85, true);
          ctx.restore();
        }
      });
    }
  }

  window.SIGNAL = { compute, Overlay };
})();
