// Atualiza todos os dados e gera site/dados.js. Uso: node atualizar.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lerCVM, montar } from './lib/cvm.mjs';
import { openZip, rows } from './lib/zip.mjs';
import { metricas } from './lib/metricas.mjs';
import { noticias } from './lib/noticias.mjs';
import './site/estrategia.js';
process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36' };
const ZIP = 'data/cvm', hoje = new Date(), ano = hoje.getFullYear();
const pega = async (u, tent = 3) => { for (let i = 1; ; i++) try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(90000) }); if (!r.ok) throw new Error(r.status + ' ' + u); return r; } catch (e) { if (i >= tent) throw e; await new Promise(s => setTimeout(s, 1500 * i)); } };
const emLotes = async (arr, n, fn) => { const q = [...arr.entries()], out = []; await Promise.all(Array.from({ length: n }, async () => { for (let x; (x = q.shift());) out[x[0]] = await fn(x[1]); })); return out; };

// 1. Balanços: baixa só o que falta ou mudou na CVM
fs.mkdirSync(ZIP, { recursive: true }); fs.mkdirSync('data/cache', { recursive: true });
const CVM = 'https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC', avisos = [];
const VS = 'data/versoes.json', versoes = fs.existsSync(VS) ? JSON.parse(fs.readFileSync(VS)) : {}; // data de cada arquivo na CVM
const lista = [];
for (let y = 2016; y <= ano; y++) lista.push(['DFP', y]);
for (let y = 2020; y <= ano; y++) lista.push(['ITR', y]);
lista.push(['FCA', ano - 1], ['FCA', ano]);
await emLotes(lista, 4, async ([t, y]) => {
  const f = `${t.toLowerCase()}_cia_aberta_${y}.zip`, d = `${ZIP}/${f}`, c = `data/cache/${f}.json.gz`;
  const tem = fs.existsSync(d) ? d : fs.existsSync(c) ? c : null;
  if (tem && y < ano - 1) return; // anos antigos já resumidos no cache
  try {
    if (tem) { const h = await fetch(`${CVM}/${t}/DADOS/${f}`, { method: 'HEAD', headers: UA, signal: AbortSignal.timeout(30000) });
      if (h.ok && versoes[f] && h.headers.get('last-modified') === versoes[f]) return; }
    const resp = await pega(`${CVM}/${t}/DADOS/${f}`), b = Buffer.from(await resp.arrayBuffer());
    fs.writeFileSync(d + '.tmp', b); openZip(d + '.tmp'); fs.renameSync(d + '.tmp', d); fs.rmSync(c, { force: true }); versoes[f] = resp.headers.get('last-modified');
  } catch (e) { fs.rmSync(d + '.tmp', { force: true }); if (!(y === ano && /^404/.test(e.message))) avisos.push(`CVM ${t} ${y}: ${tem ? 'usando a última versão baixada' : 'indisponível'}`); }
});
const E = await lerCVM(ZIP, 'data/cache');
fs.writeFileSync(VS, JSON.stringify(versoes, null, 1));
// Os zips de balanço já estão resumidos em data/cache: libera o espaço no disco
for (const f of fs.readdirSync(ZIP)) if (/^(dfp|itr)_.*\.zip$/.test(f) && fs.existsSync(`data/cache/${f}.json.gz`)) fs.rmSync(`${ZIP}/${f}`);

// 2. Mercado: Fundamentus (preço, múltiplos) e brapi (setor)
const N = s => { const v = +s.replace(/[.%]/g, '').replace(',', '.'); return Number.isFinite(v) ? v : null; };
const html = new TextDecoder('latin1').decode(await (await pega('https://www.fundamentus.com.br/resultado.php')).arrayBuffer());
const F = [...html.matchAll(/<tr[^>]*>((?:(?!<\/tr>)[\s\S])*)<\/tr>/g)].map(m => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(x => x[1].replace(/<[^>]*>/g, '').trim())).filter(x => x.length > 20);
if (F.length < 300) throw new Error('Fundamentus mudou de formato: só ' + F.length + ' linhas');
const brapi = Object.fromEntries((await (await pega('https://brapi.dev/api/quote/list?type=stock&limit=2000')).json()).stocks.map(s => [s.stock, s]));
const mapa = {}, estreia = {}, situacao = {}, segmento = {};
for (const y of [ano - 1, ano]) { const p = `${ZIP}/fca_cia_aberta_${y}.zip`; if (fs.existsSync(p)) for (const r of rows(openZip(p).text(`fca_cia_aberta_valor_mobiliario_${y}.csv`))) for (const t of (r.Codigo_Negociacao || '').toUpperCase().match(/[A-Z][A-Z0-9]{3}\d{1,2}/g) || []) { mapa[t.slice(0, 4)] = r.CNPJ_Companhia; if (r.Mercado === 'Bolsa' && r.Segmento) segmento[r.CNPJ_Companhia] = r.Segmento.replace(' de Governança Corporativa', ''); } }
// Estreia na bolsa (data mais antiga informada à CVM) e situação da empresa
for (const y of [ano - 1, ano]) { const p = `${ZIP}/fca_cia_aberta_${y}.zip`; if (!fs.existsSync(p)) continue; const z = openZip(p);
  for (const r of rows(z.text(`fca_cia_aberta_valor_mobiliario_${y}.csv`))) if (r.Mercado === 'Bolsa' && /A..es|Units/.test(r.Valor_Mobiliario)) for (const d of [r.Data_Inicio_Negociacao, r.Data_Inicio_Listagem]) if (/^(19|20)\d\d-/.test(d) && (!estreia[r.CNPJ_Companhia] || d < estreia[r.CNPJ_Companhia])) estreia[r.CNPJ_Companhia] = d;
  for (const r of rows(z.text(`fca_cia_aberta_geral_${y}.csv`))) situacao[r.CNPJ_Companhia] = r.Situacao_Emissor; }
// Processos sancionadores da CVM: empresa entre os acusados
const simples = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/ - EM RECUP.*| S[.\/ ]?A\.?( .*)?$/g, '').replace(/[^A-Z0-9 ]/g, '').trim();
const acusadas = {}; let sanc = null;
try { fs.writeFileSync(`${ZIP}/processo_sancionador.zip`, Buffer.from(await (await pega('https://dados.cvm.gov.br/dados/PROCESSO/SANCIONADOR/DADOS/processo_sancionador.zip')).arrayBuffer())); } catch { avisos.push('Processos da CVM: usando a última versão baixada'); }
if (fs.existsSync(`${ZIP}/processo_sancionador.zip`)) { sanc = openZip(`${ZIP}/processo_sancionador.zip`); for (const r of rows(sanc.text('processo_sancionador_acusado.csv'))) (acusadas[simples(r.Nome_Acusado)] ??= []).push(r.NUP); }
const polemicas = fs.existsSync('data/polemicas.json') ? JSON.parse(fs.readFileSync('data/polemicas.json')) : {};
// Empresas que informam o código errado ou em branco à CVM
const porNome = { CSNA: /^CIA SIDERURGICA NACIONAL/, CMIN: /^CSN MINERA/, BPAC: /^BCO BTG PACTUAL/, MBRF: /^(MARFRIG GLOBAL|MBRF)/, AMAR: /^MARISA LOJAS/, WDCN: /^LIVETECH/, EQPA: /^EQUATORIAL PAR/, HAGA: /^HAGA S/, OBTC: /^ORANJE/ };
for (const [k, re] of Object.entries(porNome)) if (!mapa[k]) { const h = Object.entries(E).filter(([, e]) => re.test(e.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))).sort((a, b) => a[1].ref < b[1].ref ? 1 : -1)[0]; if (h) mapa[k] = h[0]; }

const negociadas = F.filter(x => N(x[18]) > 0), on = negociadas.filter(x => /^[A-Z0-9]{4}3$/.test(x[0]));
const acoes = [], semDados = [];
for (const x of on) {
  const tk = x[0], b = brapi[tk] || Object.values(brapi).find(s => s.stock.slice(0, 4) === tk.slice(0, 4)), e = E[mapa[tk.slice(0, 4)]];
  const setor = b?.subsector || b?.sector || 'Não classificado';
  if (!e) { semDados.push(tk); continue; }
  const s = montar(e), fin = /banc|segur|previd|intermedi/i.test(setor) || (/^(BCO|BANCO) /i.test(e.nome) );
  const m = metricas(s, fin);
  if (!m || (hoje - new Date(m.ref)) / 864e5 > 300) { semDados.push(tk); continue; }
  m.liq = N(x[18]); const cnpj = mapa[tk.slice(0, 4)];
  m.estreia = estreia[cnpj] || null; m.seg = segmento[cnpj] || null;
  // 100% garantido pelo regulamento da B3; nos demais segmentos, vale o informado pelo Investidor10
  m.tag = /^(Novo Mercado|Nível 2)/.test(m.seg || '') ? 100 : null; m.valor = b?.stock === tk && b.market_cap || (N(x[2]) > 0 ? N(x[2]) * m.lucro12 : null);
  const sit = situacao[cnpj], ac = acusadas[simples(e.nome)];
  m.grave = /Recupera|Fal|Liquida|Paralisada/.test(sit || '') ? sit : ac ? `Acusada em processo da CVM (${ac.length})` : polemicas[tk]?.grave ? polemicas[tk].resumo : null;
  acoes.push({ t: tk, nome: b?.name || e.nome, cvm: e.nome, setor, preco: N(x[1]), pl: N(x[2]), pvp: N(x[3]), dy: N(x[5]), fund: { roe: N(x[17]), roic: N(x[16]), liq: N(x[18]) }, m,
    anos: s.anos.slice(-10).map(a => [a.fim, a.lucro, a.receita ?? null, s.pago[a.fim] ?? null]), pago12: s.pago12, tri: s.tri.slice(-20).map(q => [q.fim, q.lucro, q.receita ?? null]) });
}
const av = a => globalThis.Estrategia.avaliar(a.m);
acoes.sort((a, b) => av(b).nota - av(a).nota);

// 3. Cotações de 5 anos para quem passa ou fica a um ou dois critérios de passar
// Sem data na CVM, ou data recente que pode ser só mudança de código: confere a primeira negociação no Yahoo
await emLotes(acoes.filter(a => (!a.m.estreia || a.m.estreia >= '2020') && a.m.liq >= 1e5), 5, async a => { try { const j = await (await pega(`https://query1.finance.yahoo.com/v8/finance/chart/${a.t}.SA?range=5d&interval=1d`, 2)).json(), f = j.chart.result[0].meta.firstTradeDate; if (f) { const d = new Date(f * 1000).toISOString().slice(0, 10); if (!a.m.estreia || d < a.m.estreia) a.m.estreia = d; } } catch {} });
acoes.sort((a, b) => av(b).nota - av(a).nota);
const alvo = acoes.filter(a => av(a).falhas.length <= 2 && a.m.liq >= 1e5);
await emLotes(alvo, 5, async a => { try { const j = await (await pega(`https://query1.finance.yahoo.com/v8/finance/chart/${a.t}.SA?range=5y&interval=1wk`, 2)).json(), r = j.chart.result[0], c = r.indicators.quote[0].close; a.px = r.timestamp.map((t, i) => [new Date(t * 1000).toISOString().slice(0, 10), c[i] && +c[i].toFixed(2)]).filter(p => p[1]); } catch { avisos.push('Sem histórico de cotação para ' + a.t); } });

// Cotação mensal de 10 anos, para comparar com o lucro anual na página Oportunidades. Cada ponto é o fechamento do mês
await emLotes(alvo.filter(a => av(a).falhas.length <= 1), 5, async a => { try { const r = (await (await pega(`https://query1.finance.yahoo.com/v8/finance/chart/${a.t}.SA?range=10y&interval=1mo`, 2)).json()).chart.result[0], c = r.indicators.quote[0].close, m = {}; r.timestamp.forEach((t, i) => { if (!c[i]) return; const d = new Date(t * 1000 + 108e5), f = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)); m[(f > hoje ? hoje : f).toISOString().slice(0, 10)] = +c[i].toFixed(2); }); a.pxm = Object.entries(m); } catch { avisos.push('Sem cotação de 10 anos para ' + a.t); } });

// Momento atual: preço, variação do dia e últimos 5 pregões a cada 15 minutos
await emLotes(alvo.filter(a => av(a).falhas.length <= 1), 5, async a => { try { const r = (await (await pega(`https://query1.finance.yahoo.com/v8/finance/chart/${a.t}.SA?range=5d&interval=15m`, 2)).json()).chart.result[0], c = r.indicators.quote[0].close, s = r.timestamp.map((t, i) => [t, c[i]]).filter(x => x[1]), p = r.meta.regularMarketPrice, dh = t => new Date((t - 10800) * 1000).toISOString().slice(0, 10), q = r.meta.regularMarketTime, ant = s.filter(x => dh(x[0]) < dh(q)).at(-1)?.[1];
  if (!p) return; a.vivo = { p, q: new Date(q * 1000).toISOString(), dia: ant ? (p / ant - 1) * 100 : null, sem: r.meta.chartPreviousClose ? (p / r.meta.chartPreviousClose - 1) * 100 : null, s: s.map(x => [x[0], +x[1].toFixed(2)]) }; a.preco = p; if (a.px?.length) a.px.at(-1)[1] = p; } catch { avisos.push('Sem cotação do momento para ' + a.t); } });

// Cotações das demais ações com negociação mínima. São públicas e vão em um arquivo à parte, que o site não carrega
// Na atualização de hora em hora, reaproveita as que já estão no ar para não sobrecarregar a fonte
let precos = {};
if (process.env.RAPIDO === 'true') try { precos = await (await pega('https://granadanerd-wq.github.io/radar/precos.json', 1)).json(); } catch {}
await emLotes(acoes.filter(a => !a.px && !precos[a.t] && a.m.liq >= 1e5), 5, async a => { try { const r = (await (await pega(`https://query1.finance.yahoo.com/v8/finance/chart/${a.t}.SA?range=5y&interval=1wk`, 1)).json()).chart.result[0], c = r.indicators.quote[0].close; precos[a.t] = r.timestamp.map((t, i) => [new Date(t * 1000).toISOString().slice(0, 10), c[i] && +c[i].toFixed(2)]).filter(p => p[1]); } catch {} });
fs.writeFileSync('site/precos.json', JSON.stringify(precos));

// 4. Histórico diário, para mostrar quem entrou e quem saiu
const dia = new Date(hoje - hoje.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), H = 'data/historico.json';
const hist = fs.existsSync(H) ? JSON.parse(fs.readFileSync(H)) : {};
hist[dia] = acoes.filter(a => av(a).aprovada).map(a => a.t); fs.writeFileSync(H, JSON.stringify(hist));
const conf = fs.existsSync('data/conferencia.json') ? JSON.parse(fs.readFileSync('data/conferencia.json')) : {};
// A data da CVM pode ser a do Novo Mercado: usa a estreia mais antiga do Investidor10, mas só em quem já passava no corte de 2020
for (const a of acoes) { a.m.tag ??= conf[a.t]?.tag ?? null; const y = conf[a.t]?.estreia; if (y && a.m.estreia && a.m.estreia < '2020' && String(y) < a.m.estreia.slice(0, 4)) a.m.estreia = y + '-12-31'; }
// Alerta de cada aprovada por dia, para mostrar o que mudou
const ia = fs.existsSync('data/ia.json') ? JSON.parse(fs.readFileSync('data/ia.json')) : {};
const fatores = JSON.parse(fs.readFileSync('data/fatores.json')); // Política, juros e agro: texto conferido em reportagens, com data
{ const e = fatores.evento; e.reacao = Object.fromEntries(acoes.filter(a => a.px).map(a => { const p = Object.fromEntries(a.px); return [a.t, p[e.antes] && p[e.depois] ? (p[e.depois] / p[e.antes] - 1) * 100 : null]; }).filter(x => x[1] != null)); }
const MF = 'data/momentos.json', moms = fs.existsSync(MF) ? JSON.parse(fs.readFileSync(MF)) : {};
moms[dia] = Object.fromEntries(acoes.filter(a => av(a).aprovada).map(a => [a.t, globalThis.Estrategia.momento(a, true, ia)?.id]).filter(x => x[1]));
for (const k of Object.keys(moms).sort().slice(0, -60)) delete moms[k]; fs.writeFileSync(MF, JSON.stringify(moms));
const arred = (k, v) => typeof v === 'number' && !Number.isInteger(v) ? +v.toFixed(3) : v;
fs.writeFileSync('site/dados.js', 'window.DADOS=' + JSON.stringify({ gerado: hoje.toISOString(), dia, papeis: negociadas.length, on: on.length, analisadas: acoes.length, semDados, avisos, hist, moms, ia, fatores, conf, polemicas, acoes }, arred) + ';');
console.log(`Papéis negociados: ${negociadas.length} | ON: ${on.length} | com balanço válido: ${acoes.length} | aprovadas: ${hist[dia].length}`);
console.log('Aprovadas:', hist[dia].join(', ')); if (avisos.length) console.log('Avisos:', avisos.join('; '));

// 5. Notícias públicas do mercado; se falhar, mantém as últimas
const NF = 'data/noticias.json';
try { const n = await noticias(pega, acoes.filter(a => av(a).aprovada)); // "porto seguro" em minúsculas é a expressão, não a empresa
  if (n.suas.PSSA3) n.suas.PSSA3 = n.suas.PSSA3.filter(x => /PSSA3/.test(x.t) || !/porto seguro/.test(x.t)); fs.writeFileSync(NF, JSON.stringify(n)); console.log(`Notícias: ${n.temas.length} assuntos, ${Object.values(n.suas).flat().length} das aprovadas, ${n.indices.length} índices, ${n.falhas} buscas falharam`); } catch (e) { console.log('Notícias: mantidas as últimas.', e.message); }
if (fs.existsSync(NF)) fs.writeFileSync('site/noticias.js', 'window.NOTICIAS=' + fs.readFileSync(NF, 'utf8') + ';');

// 6. Conferência no Investidor10, no máximo uma vez por semana
if (!versoes.conferencia || hoje - new Date(versoes.conferencia) > 6.5 * 864e5) await import('./conferir.mjs').then(() => { versoes.conferencia = hoje.toISOString(); fs.writeFileSync(VS, JSON.stringify(versoes, null, 1)); }).catch(e => console.log('Conferência adiada:', e.message));

// Marca pequena que a página aberta consulta para saber se há dados novos
fs.writeFileSync('site/versao.json', JSON.stringify({ gerado: hoje.toISOString() }));
