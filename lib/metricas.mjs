import { fimMes } from './cvm.mjs';
export function metricas(s, fin) {
  const t = s.tri, ult = t.at(-1); if (!ult) return null;
  const porFim = Object.fromEntries(t.map(x => [x.fim, x]));
  const doze = (fim, c) => { let v = 0; for (let i = 0; i < 4; i++) { const q = porFim[fimMes(fim, -3 * i)]; if (q?.[c] === undefined) return null; v += q[c]; } return v; };
  const ltm = {}; for (const c of ['receita', 'ebit', 'lair', 'ir', 'da', 'lucro']) ltm[c] = doze(ult.fim, c);
  if (ltm.lucro === null) return null;
  const anos = s.anos.slice(-10);
  const pontos = anos.map(a => ({ fim: a.fim, v: a.lucro }));
  if (pontos.length && ult.fim > pontos.at(-1).fim) pontos.push({ fim: ult.fim, v: ltm.lucro, ltm: true });
  const temLtm = pontos.at(-1)?.ltm, jan = pontos.slice(-(temLtm ? 7 : 6)); // últimos 5 anos de variação + base
  let pico = -Infinity, queda = 0;
  for (const x of jan) { pico = Math.max(pico, x.v); if (pico > 0) queda = Math.max(queda, (pico - x.v) / pico * 100); else queda = 100; }
  const alvoIni = fimMes(pontos.at(-1)?.fim ?? ult.fim, -60);
  // base: ano fechado mais próximo de 5 anos atrás
  const base = anos.slice().sort((a, b) => Math.abs(new Date(a.fim) - new Date(alvoIni)) - Math.abs(new Date(b.fim) - new Date(alvoIni)))[0];
  const dt = base ? (new Date(ult.fim) - new Date(base.fim)) / 864e5 / 365.25 : 0;
  const cagr = base && dt >= 3.9 && base.lucro > 0 && ltm.lucro > 0 ? ((ltm.lucro / base.lucro) ** (1 / dt) - 1) * 100 : null;
  let r2 = null;
  if (pontos.length >= 4 && pontos.every(x => x.v > 0)) {
    const X = pontos.map(p => +new Date(p.fim) / 3.156e10), Y = pontos.map(p => Math.log(p.v)), n = X.length;
    const mx = X.reduce((a, b) => a + b) / n, my = Y.reduce((a, b) => a + b) / n;
    let sxy = 0, sxx = 0, syy = 0; X.forEach((x, i) => { sxy += (x - mx) * (Y[i] - my); sxx += (x - mx) ** 2; syy += (Y[i] - my) ** 2; });
    r2 = sxy > 0 ? sxy * sxy / (sxx * syy) : 0;
  }
  let alta = 0, total = 0;
  for (let i = 0; i < 8; i++) { const f = fimMes(ult.fim, -3 * i), a = porFim[f], b = porFim[fimMes(f, -12)]; if (a && b) { total++; if (a.lucro > b.lucro) alta++; } }
  const ant = doze(fimMes(ult.fim, -12), 'lucro');
  const b = s.bal.filter(x => x.fim <= ult.fim).at(-1);
  const roe = b?.pl > 0 ? ltm.lucro / b.pl * 100 : null;
  let roic = null, roicBruto = null, dl = null;
  // Trimestres fora do padrão: lucro acima de 2,5x a mediana dos 8 trimestres anteriores
  const mediana = v => { const o = v.slice().sort((a, b) => a - b), n = o.length; return n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2; };
  const atipicos = []; let excLucro = 0, excEbit = 0;
  for (let i = 0; i < 4; i++) { const q = porFim[fimMes(ult.fim, -3 * i)], idx = t.indexOf(q), ant8 = t.slice(Math.max(0, idx - 8), idx); if (ant8.length < 6) continue;
    const md = mediana(ant8.map(x => x.lucro)); if (md > 0 && q.lucro > 2.5 * md) { atipicos.push([q.fim, q.lucro, md]); excLucro += q.lucro - md;
      const eb = ant8.map(x => x.ebit).filter(x => x !== undefined); if (eb.length >= 6 && q.ebit !== undefined) excEbit += Math.max(0, q.ebit - mediana(eb)); } }
  let roicAj = null;
  const liq = b ? b.divida - b.caixa : null, ebitda = ltm.ebit !== null && ltm.da !== null ? ltm.ebit + ltm.da : null;
  if (!fin && b && ltm.ebit !== null) {
    let ali = ltm.lair > 0 && ltm.ir !== null ? -ltm.ir / ltm.lair : 0.34; ali = Math.max(0, Math.min(0.34, ali));
    const cap = b.plTotal + liq; if (cap > 0) { roic = ltm.ebit * (1 - ali) / cap * 100; roicAj = (ltm.ebit - excEbit) * (1 - ali) / cap * 100; }
    if (b.pl + b.divida > 0) roicBruto = ltm.ebit * (1 - ali) / (b.pl + b.divida) * 100;
    if (ebitda > 0) dl = liq / ebitda; else if (liq <= 0) dl = 0;
  }
  const jan10 = [...anos.map(a => a.lucro), ltm.lucro];
  const corte = fimMes(ult.fim, -60), aportes = s.aportes.filter(a => a[0] > corte).sort((a, b) => a[0] < b[0] ? -1 : 1), somaAp = aportes.reduce((t, a) => t + a[1], 0);
  let sobe = 0; for (let i = 1; i < pontos.length; i++) if (pontos[i].v > pontos[i - 1].v) sobe++;
  const operacional = ltm.lair > 0 && ltm.ebit !== null ? ltm.ebit / ltm.lair : null;
  return { fin, ref: ult.fim, nAnos: s.anos.length, aportes, aportePct: b?.pl > 0 ? somaAp / b.pl * 100 : null, sobe, sobeDe: pontos.length - 1, prejuizos: jan10.filter(v => v <= 0).length, queda, cagr, r2, triAlta: alta, triTotal: total,
    roe, roic, roicBruto, dl, atipicos, roeAj: b?.pl > 0 ? (ltm.lucro - excLucro) / b.pl * 100 : null, roicAj, lucro12: ltm.lucro, receita12: ltm.receita, ebitda12: ebitda, dividaLiq: fin ? null : liq, pl: b?.pl ?? null,
    cresc12: ant > 0 ? (ltm.lucro / ant - 1) * 100 : null, margem: ltm.receita > 0 ? ltm.lucro / ltm.receita * 100 : null, operacional };
}
