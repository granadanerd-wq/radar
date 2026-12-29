// Lucro de 12 meses e cotação no mesmo gráfico. Os dois partem de 100, para usar uma escala só.
globalThis.comparativo = (a, mostra, some, cartao) => {
  const NS = 'http://www.w3.org/2000/svg', v = (t, p, x) => { const e = document.createElementNS(NS, t); for (const k in p) e.setAttribute(k, p[k]); if (x != null) e.textContent = x; return e; };
  const luc = a.tri.map((q, i) => i < 3 ? null : [q[0], a.tri.slice(i - 3, i + 1).reduce((s, x) => s + x[1], 0)]).filter(Boolean), px = a.px?.filter(p => luc.length && p[0] >= luc[0][0]) || [];
  if (luc.length < 6 || px.length < 30 || luc[0][1] <= 0) return null;
  const L = luc.map(x => [+new Date(x[0]), x[1] / luc[0][1] * 100, x[0]]), C = px.map(x => [+new Date(x[0]), x[1] / px[0][1] * 100, x[0], x[1]]);
  const W = cartao ? 460 : 960, H = cartao ? 210 : 260, l = cartao ? 36 : 46, r = 112, b = 24, t = 14, t0 = L[0][0], t1 = C.at(-1)[0], vs = [...L, ...C].map(x => x[1]), mn = Math.min(0, ...vs), mx = Math.max(...vs), st = [10, 20, 25, 50, 100, 200, 500, 1000, 2000, 5000].find(k => (mx - mn) / k <= 5) || 10000, y0 = Math.floor(mn / st) * st, y1 = Math.ceil(mx / st) * st;
  const X = d => l + (d - t0) / (t1 - t0) * (W - l - r), Y = k => t + (y1 - k) / (y1 - y0) * (H - t - b), g = v('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Lucro e cotação de ${a.t}, partindo de 100. Lucro em ${Math.round(L.at(-1)[1])}, cotação em ${Math.round(C.at(-1)[1])}.` });
  for (let k = y0; k <= y1; k += st) g.append(v('line', { x1: l, x2: W - r, y1: Y(k), y2: Y(k), stroke: k === 100 ? 'var(--eixo)' : 'var(--lin)' }), v('text', { x: l - 8, y: Y(k) + 4, 'text-anchor': 'end' }, k));
  for (let y = new Date(t0).getUTCFullYear() + 1; Date.UTC(y, 0, 1) <= t1; y++) g.append(v('text', { x: X(Date.UTC(y, 0, 1)), y: H - 6, 'text-anchor': 'middle' }, y));
  let yl = Y(L.at(-1)[1]), yc = Y(C.at(-1)[1]); if (Math.abs(yl - yc) < 18) { const m = (yl + yc) / 2, s = yl <= yc ? -9 : 9; yl = m + s; yc = m - s; }
  for (const [d, cor, nome, y] of [[C, 'var(--tx2)', 'Cotação', yc], [L, 'var(--az)', 'Lucro', yl]]) g.append(v('path', { d: 'M' + d.map(p => X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('L'), fill: 'none', stroke: cor, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }), v('circle', { cx: X(d.at(-1)[0]), cy: Y(d.at(-1)[1]), r: 4, fill: cor, stroke: 'var(--sup)', 'stroke-width': 2 }), v('circle', { cx: W - r + 18, cy: y, r: 4, fill: cor }), v('text', { x: W - r + 27, y: y + 4, class: 'val' }, `${nome} ${Math.round(d.at(-1)[1])}`));
  const m = v('line', { y1: t, y2: H - b, stroke: 'var(--eixo)', visibility: 'hidden' }), hit = v('rect', { x: l, y: t, width: W - l - r, height: H - t - b, fill: 'transparent' }); g.append(m, hit);
  hit.addEventListener('pointermove', e => { const q = g.getBoundingClientRect(), d = t0 + ((e.clientX - q.left) / q.width * W - l) / (W - l - r) * (t1 - t0), c = C.reduce((x, y) => Math.abs(y[0] - d) < Math.abs(x[0] - d) ? y : x), f = L.filter(x => x[0] <= c[0]).at(-1); m.setAttribute('x1', X(c[0])); m.setAttribute('x2', X(c[0])); m.setAttribute('visibility', 'visible'); mostra(e, `Cotação ${Math.round(c[1])} · Lucro ${Math.round(f[1])}`, `R$ ${c[3].toFixed(2).replace('.', ',')} em ${c[2].split('-').reverse().join('/')}`); });
  hit.addEventListener('pointerleave', () => { some(); m.setAttribute('visibility', 'hidden'); });
  return g;
};
