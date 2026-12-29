// Notícias públicas do mercado: agrupa manchetes sobre o mesmo assunto e ordena por quantos veículos falaram dele.
// Guarda só título, veículo, horário e link. O texto da matéria fica no site de quem publicou.
const VEICULOS = { 'infomoney.com.br': 'InfoMoney', 'moneytimes.com.br': 'Money Times', 'valor.globo.com': 'Valor Econômico', 'valorinveste.globo.com': 'Valor Investe', 'pipelinevalor.globo.com': 'Pipeline', 'estadao.com.br': 'Estadão', 'exame.com': 'Exame', 'uol.com.br': 'UOL', 'folha.uol.com.br': 'Folha', 'suno.com.br': 'Suno', 'investalk.bb.com.br': 'InvesTalk', 'borainvestir.b3.com.br': 'Bora Investir', 'seudinheiro.com': 'Seu Dinheiro', 'investing.com': 'Investing.com', 'cnnbrasil.com.br': 'CNN Brasil', 'g1.globo.com': 'g1', 'oglobo.globo.com': 'O Globo', 'bpmoney.com.br': 'BP Money', 'istoedinheiro.com.br': 'IstoÉ Dinheiro', 'forbes.com.br': 'Forbes', 'braziljournal.com': 'Brazil Journal', 'neofeed.com.br': 'NeoFeed', 'bloomberglinea.com.br': 'Bloomberg Línea', 'reuters.com': 'Reuters', 'advfn.com': 'ADVFN', 'bmcnews.com.br': 'BM&C News', 'gazetadopovo.com.br': 'Gazeta do Povo', 'jovempan.com.br': 'Jovem Pan', 'agenciabrasil.ebc.com.br': 'Agência Brasil', 'investnews.com.br': 'InvestNews', 'veja.abril.com.br': 'Veja', 'poder360.com.br': 'Poder360', 'correiobraziliense.com.br': 'Correio Braziliense', 'metropoles.com': 'Metrópoles', 'r7.com': 'R7', 'terra.com.br': 'Terra' };
const BUSCAS = ['Ibovespa', 'ações B3', 'bolsa de valores empresas', 'Ibovespa dólar fechamento', 'dividendos JCP anuncia', 'Petrobras Vale ações', 'Copom Selic juros mercado', 'Wall Street bolsas', 'fato relevante aquisição ações', 'balanço lucro trimestre ações'];
// Política e economia: a manchete precisa falar de governo e também de mercado
const POLITICA = ['governo mercado Ibovespa fiscal', 'Lula bolsa ações investidores', 'Congresso pacote fiscal dólar juros', 'Banco do Brasil governo agronegócio inadimplência'];
const GOV = /governo|lula|congresso|senado|c[âa]mara|fiscal|minist|fazenda|elei[çt]|\bPEC\b|\bSTF\b|planalto|tarif|imposto|estata|agroneg|\bagro\b/i, MERC = /ibovespa|bolsa|mercado|a[çc][õo]es|d[óo]lar|juros|selic|investid|\bB3\b|BBAS3|Banco do Brasil|copom/i;
// Como a imprensa chama as empresas; as demais usam o código e a primeira palavra do nome
const APELIDO = { WEGE: 'WEG', BBSE: 'BB Seguridade', B3SA: null, ITUB: 'Itaú', ITSA: 'Itaúsa', RADL: 'Raia Drogasil|RD Saúde', POMO: 'Marcopolo', PSSA: 'Porto Seguro', ABEV: 'Ambev', CPFE: 'CPFL', CXSE: 'Caixa Seguridade', EGIE: 'Engie', SBSP: 'Sabesp', VALE: 'Vale', PETR: 'Petrobras', BBAS: 'Banco do Brasil', LREN: 'Renner', TOTS: 'Totvs', VIVT: 'Telefônica|Vivo', TIMS: 'TIM', PRIO: 'Prio' };
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const VAZIAS = new Set('para com que dos das por uma uns umas mais menos como sobre apos entre ate sem sob seu sua seus suas nos nas pela pelo pelos pelas ser sao foi vai vao tem ter esta este isso essa esse veja saiba entenda confira hoje ontem dia dias ano anos mes nesta neste nesse nessa segunda terca quarta quinta sexta feira tempo real the and pode podem deve devem ainda quando onde quem qual quais diz fala'.split(' '));
const solta = s => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&(quot|apos|lt|gt|nbsp|amp);/g, (_, e) => ({ quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', amp: '&' })[e]).replace(/\s+/g, ' ').trim();
const veiculo = u => { let d; try { d = new URL(u).hostname; } catch { return null; } for (; d.includes('.'); d = d.slice(d.indexOf('.') + 1)) if (VEICULOS[d]) return VEICULOS[d]; return null; };
const TICKER = /\b[A-Z][A-Z0-9]{3}(?:11|[3-8])\b/g;

async function busca(pega, q, prazo) {
  const x = await (await pega(`https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:' + prazo)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`, 2)).text();
  return [...x.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, i]) => {
    const p = t => solta(i.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] || ''), src = p('source'), f = veiculo(i.match(/<source[^>]*url="([^"]*)"/)?.[1] || '');
    let t = p('title'); if (src && t.endsWith(' - ' + src)) t = t.slice(0, -src.length - 3); t = t.replace(/^Tempo real:\s*/i, '').replace(/\s+[|–-]\s+(Finanças|Mercados?|Empresas|Economia|Brasil)$/i, '').replace(/\s+Por (Reuters|Estadão Conteúdo|Investing\.com)$/i, '').trim();
    return { t, u: p('link'), f, q: new Date(p('pubDate')).toISOString() };
  }).filter(n => n.f && /^https:\/\//.test(n.u) && n.t.length > 24 && !/Cotação(,| e)|gráfico e análise|em Tempo Real$/i.test(n.t));
}
const palavras = t => new Set(norm(t).replace(/(\d)[.,](\d)/g, '$1$2').match(/[a-z0-9]{3,}/g)?.filter(w => !VAZIAS.has(w)).map(w => /^[a-z]{4}\d{1,2}$/.test(w) ? w.slice(0, 4) + '#' : w.length > 5 ? w.slice(0, 6) : w) || []);
export function agrupa(itens) {
  const vistos = new Map(); for (const n of itens) { const k = n.f + norm(n.t); if (!vistos.has(k)) vistos.set(k, { ...n, w: palavras(n.t) }); }
  const ls = [...vistos.values()].sort((a, b) => a.q < b.q ? 1 : -1), df = {}; for (const n of ls) for (const w of n.w) df[w] = (df[w] || 0) + 1;
  const idf = w => Math.log(1 + ls.length / df[w]), peso = s => [...s].reduce((a, w) => a + idf(w), 0);
  const sim = (a, b) => { const c = [...a.w].filter(w => b.w.has(w)); return c.length < 2 ? 0 : 2 * peso(c) / (peso(a.w) + peso(b.w)); };
  // Junta aos poucos os dois grupos mais parecidos, pela semelhança média
  let G = ls.map(n => [n]); const S = new Map(), s = (a, b) => { const k = ls.indexOf(a) * 1e4 + ls.indexOf(b); if (!S.has(k)) S.set(k, sim(a, b)); return S.get(k); };
  const media = (a, b) => { let t = 0; for (const x of a) for (const y of b) t += s(x, y); return t / a.length / b.length; };
  let M = G.map((a, i) => G.map((b, j) => j > i ? media(a, b) : 0));
  for (;;) { let m = 0, p, q; for (let i = 0; i < G.length; i++) if (G[i]) for (let j = i + 1; j < G.length; j++) if (G[j] && M[i][j] > m) { m = M[i][j]; p = i; q = j; }
    if (m < 0.24) break; const a = G[p].length, b = G[q].length; for (let k = 0; k < G.length; k++) if (G[k] && k !== p && k !== q) { const g = (x, y) => x < y ? M[x][y] : M[y][x], v = (g(p, k) * a + g(q, k) * b) / (a + b); if (p < k) M[p][k] = v; else M[k][p] = v; } G[p] = [...G[p], ...G[q]]; G[q] = null; }
  return G.filter(Boolean).map(g => { const w = {}; g.forEach(n => n.w.forEach(x => { w[x] = (w[x] || 0) + 1; }));
    const cent = n => [...n.w].reduce((a, x) => a + w[x], 0) / Math.sqrt(n.w.size + 3), ord = g.slice().sort((a, b) => cent(b) - cent(a)), porF = new Map(); for (const n of ord) if (!porF.has(n.f)) porF.set(n.f, n);
    const u = [...porF.values()].map(({ t, u, f, q }) => ({ t, u, f, q })); return { ...u[0], q: g.reduce((a, n) => n.q > a ? n.q : a, ''), n: u.length, tk: [...new Set(g.flatMap(n => n.t.match(TICKER) || []))].slice(0, 4), outras: u.slice(1, 9) }; })
    .sort((a, b) => b.n - a.n || (a.q < b.q ? 1 : -1));
}
export async function noticias(pega, aprovadas) {
  // No máximo 4 pedidos por vez, para o servidor não recusar
  const fila = [], lote = async fs => { const out = []; await Promise.all(Array.from({ length: 4 }, async () => { for (let f; (f = fs.shift());) try { out.push(await f()); } catch { fila.push(1); } })); return out; };
  const geral = await lote(BUSCAS.map(q => () => busca(pega, q, '2d')));
  const suas = await lote(aprovadas.map(a => async () => { const r = a.t.slice(0, 4), nome = r in APELIDO ? APELIDO[r] : a.nome.split(/\s+/)[0].length > 3 ? a.nome.split(/\s+/)[0] : null, re = new RegExp(`\\b${r}\\d{1,2}\\b` + (nome ? `|(?<![\\p{L}])(${nome})(?![\\p{L}])` : ''), 'iu');
      const g = agrupa((await busca(pega, nome ? `${a.t} OR "${nome.split('|')[0]}" ações` : a.t, '15d')).filter(n => re.test(n.t))).sort((x, y) => x.q < y.q ? 1 : -1).slice(0, 4).map(({ t, u, f, q, n }) => ({ t, u, f, q, n })); return [a.t, g]; }));
  const indices = await lote([['Ibovespa', '^BVSP', 0], ['Dólar', 'BRL=X', 2, 'R$ '], ['S&P 500', '^GSPC', 0], ['Petróleo Brent', 'BZ=F', 2, 'US$ ']].map(([nome, s, casas, un], ordem) => async () => { const r = (await (await pega(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?range=5d&interval=1d`, 2)).json()).chart.result[0], c = r.indicators.quote[0].close.filter(x => x != null), p = r.meta.regularMarketPrice ?? c.at(-1); return { ordem, nome, casas, un: un || '', p, v: (p / c.at(-2) - 1) * 100, q: new Date(r.meta.regularMarketTime * 1000).toISOString() }; }));
  indices.sort((a, b) => a.ordem - b.ordem);
  const pol = await lote(POLITICA.map(q => () => busca(pega, q, '3d'))), politica = agrupa([...pol.flat(), ...geral.flat()].filter(n => GOV.test(n.t) && MERC.test(n.t))).slice(0, 6);
  const temas = agrupa(geral.flat()).slice(0, 14);
  if (temas.length < 5) throw new Error('poucas notícias recebidas');
  return { gerado: new Date().toISOString(), falhas: fila.length, indices, temas, politica, suas: Object.fromEntries(suas) };
}
