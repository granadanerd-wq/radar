// Confere os finalistas no Investidor10 e grava data/conferencia.json. Uso: node conferir.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import './site/estrategia.js';
process.chdir(path.dirname(fileURLToPath(import.meta.url)));
globalThis.window = {}; (0, eval)(fs.readFileSync('site/dados.js', 'utf8'));
const h = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131', 'X-Requested-With': 'XMLHttpRequest' };
const alvo = window.DADOS.acoes.filter(a => { const f = globalThis.Estrategia.avaliar(a.m).falhas; return a.m.liq >= 5e5 && f.length <= 1; });
const g = async u => { const r = await fetch(u, { headers: h, signal: AbortSignal.timeout(40000) }); if (!r.ok) throw new Error(r.status); return r.text(); };
const conf = {}, fila = [...alvo];
await Promise.all([1, 2, 3].map(async () => { for (let a; (a = fila.shift());) try {
  const pag = await g(`https://investidor10.com.br/acoes/${a.t.toLowerCase()}/`), id = pag.match(/historico-indicadores\/(\d+)/)[1];
  const j = JSON.parse(await g(`https://investidor10.com.br/api/historico-indicadores/${id}/10`));
  const at = n => { const k = Object.keys(j).find(k => k.replace(/\s/g, '').toLowerCase() === n); const v = k && j[k].find(x => x.year === 'Atual')?.value; return v === undefined || v === null || v === '' ? null : +v; };
  conf[a.t] = { estreia: +(pag.replace(/<[^>]*>/g, ' ').match(/Ano de estreia[^:]*:?\s*(\d{4})/i)?.[1]) || null, roe: at('roe'), roic: at('roic'), dl: at('dívidalíquida/ebitda') ?? at('dividaliquida/ebitda'), tag: +(pag.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').match(/Tag Along[^\d%]{0,40}(\d{2,3})(?:,\d+)?\s*%/)?.[1]) || null };
} catch (e) { console.log(a.t, 'sem conferência:', e.message); } }));
if (Object.keys(conf).length) {
  fs.writeFileSync('data/conferencia.json', JSON.stringify(conf));
  window.DADOS.conf = conf; for (const a of window.DADOS.acoes) if (conf[a.t]?.tag) a.m.tag = conf[a.t].tag; fs.writeFileSync('site/dados.js', 'window.DADOS=' + JSON.stringify(window.DADOS) + ';');
}
if (process.argv.includes('-v')) for (const a of alvo) { const c = conf[a.t] || {}, f = x => x == null ? '-' : (+x).toFixed(1); console.log(`${a.t.padEnd(6)} ROE ${f(a.m.roe)}/${f(c.roe)}  ROIC ${f(a.m.roic)}/${f(c.roic)}  DL ${f(a.m.dl)}/${f(c.dl)} | tri: ${a.tri.slice(-13).map(q => Math.round(q[1] / 1e6))}`); }
