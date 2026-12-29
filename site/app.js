(() => {
const D = window.DADOS, S = globalThis.Estrategia, NT = window.NOTAS || { itens: {} };
const $ = s => document.querySelector(s), app = $('#app'), NS = 'http://www.w3.org/2000/svg';
const h = (t, p = {}, ...f) => { const e = document.createElement(t); for (const [k, v] of Object.entries(p)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : v !== false && v != null && e.setAttribute(k, v); e.append(...f.flat().filter(x => x != null)); return e; };
const v = (t, p = {}, x) => { const e = document.createElementNS(NS, t); for (const k in p) e.setAttribute(k, p[k]); if (x != null) e.textContent = x; return e; };
if (!D) { app.append(h('p', {}, 'Os dados ainda não foram gerados. Abra o arquivo "Abrir Radar.cmd".')); return; }
const nf = (x, d = 1) => x == null || !isFinite(x) ? '–' : x.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const pc = (x, d = 1) => x == null ? '–' : nf(x, d) + '%', xs = x => x == null ? '–' : nf(x, 1) + 'x';
const din = x => { if (x == null) return '–'; const a = Math.abs(x), s = x < 0 ? '−' : ''; return a >= 1e9 ? `${s}R$ ${nf(a / 1e9)} bi` : a >= 1e6 ? `${s}R$ ${nf(a / 1e6, a < 1e7 ? 1 : 0)} mi` : `${s}R$ ${nf(a / 1e3, 0)} mil`; };
const dt = s => s.split('-').reverse().join('/'), triN = f => { const [a, m] = f.split('-'); return Math.ceil(m / 3) + 'T' + a.slice(2); };
const nome = a => { const n = a.nome.replace(/\s+S\.?[\/ ]?A\.?(\s.*)?$/i, '').trim(); return n !== n.toUpperCase() || n.length < 5 ? n : n.toLowerCase().replace(/(^|[\s\-&.])(\p{L})/gu, (m, x, y) => x + y.toUpperCase()).replace(/ (E|De|Da|Do|Das|Dos) /g, x => x.toLowerCase()); };

let P = { ...S.PADRAO }; try { P = { ...P, ...JSON.parse(localStorage.getItem('regras-mudadas') || '{}') }; } catch {}
let L, ok, cart;
function calc() { L = D.acoes.map(a => ({ ...a, av: S.avaliar(a.m, P) })).sort((a, b) => b.av.nota - a.av.nota); ok = L.filter(a => a.av.aprovada); cart = S.carteira(ok); }
calc();
const mudou = () => Object.keys(S.PADRAO).some(k => P[k] !== S.PADRAO[k]);

const dica = $('#dica');
function mostra(e, val, rot) { dica.replaceChildren(h('strong', {}, val), rot); const pai = $('#ficha').open ? $('#ficha') : document.body; if (dica.parentNode !== pai) pai.append(dica); dica.hidden = false;
  const r = e.target.getBoundingClientRect(), x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top; dica.style.left = Math.max(8, Math.min(innerWidth - dica.offsetWidth - 8, x + 12)) + 'px'; dica.style.top = Math.max(8, y - dica.offsetHeight - 12) + 'px'; }
const some = () => { dica.hidden = true; };

function tabelaNum(cab, linhas) { return h('details', {}, h('summary', {}, 'Ver números'), h('div', { class: 'cx' }, h('table', {}, h('tr', {}, cab.map(c => h('th', {}, c))), linhas.map(l => h('tr', {}, l.map(c => h('td', {}, c))))))); }
function escala(mn, mx) { const am = (mx - mn) || 1, b = 10 ** Math.floor(Math.log10(am / 3)), st = [1, 2, 5, 10].map(k => k * b).find(k => am / k <= 4.5), o = []; for (let y = Math.floor(mn / st) * st; ; y += st) { o.push(y); if (y >= mx - st * 1e-9) break; } return o; }
const eixo = (x, tk) => { const m = Math.max(...tk.map(Math.abs)); const [d, u] = m >= 1e9 ? [1e9, ' bi'] : m >= 1e6 ? [1e6, ' mi'] : [1e3, ' mil']; return x === 0 ? '0' : nf(x / d, tk.some(t => Math.abs(t / d % 1) > 1e-6) ? 1 : 0) + u; };
function barras(tit, sub, dados) { // dados: [rótulo, valor, rótulo completo]
  const W = 460, H = 210, l = 52, b = 24, t = 20, vs = dados.map(d => d[1]), tk = escala(Math.min(0, ...vs), Math.max(0, ...vs)), y0 = tk[0], y1 = tk.at(-1);
  const Y = x => t + (y1 - x) / (y1 - y0) * (H - t - b), sl = (W - l) / dados.length, w = Math.min(24, sl - 4), g = v('svg', { viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': tit });
  for (const k of tk) g.append(v('line', { x1: l, x2: W, y1: Y(k), y2: Y(k), stroke: k === 0 ? 'var(--eixo)' : 'var(--lin)' }), v('text', { x: l - 8, y: Y(k) + 4, 'text-anchor': 'end' }, eixo(k, tk)));
  const pula = Math.ceil(46 / sl);
  dados.forEach(([r, x, full], i) => { const cx = l + sl * i + sl / 2, y = Y(x), z = Y(0), alt = Math.max(1, Math.abs(z - y)), q = Math.min(4, alt), s = x < 0 ? -1 : 1, e = z - s * alt;
    const p = v('path', { d: `M${cx - w / 2} ${z}V${e + s * q}Q${cx - w / 2} ${e} ${cx - w / 2 + q} ${e}H${cx + w / 2 - q}Q${cx + w / 2} ${e} ${cx + w / 2} ${e + s * q}V${z}Z`, class: 'barra' + (x < 0 ? ' neg' : ''), tabindex: 0, role: 'img', 'aria-label': `${full}: ${din(x)}` });
    p.addEventListener('pointermove', e => mostra(e, din(x), full)); p.addEventListener('focus', e => mostra(e, din(x), full)); p.addEventListener('pointerleave', some); p.addEventListener('blur', some); g.append(p);
    if ((dados.length - 1 - i) % pula === 0) g.append(v('text', { x: cx, y: H - 6, 'text-anchor': 'middle' }, r));
    if (i === dados.length - 1) g.append(v('text', { x: Math.min(cx, W - 30), y: Math.min(y, z) - 6, 'text-anchor': 'middle', class: 'val' }, din(x).replace('R$ ', ''))); });
  return h('section', { class: 'gr' }, h('h3', {}, tit), h('p', { class: 'sub' }, sub), g, tabelaNum(['Período', 'Valor'], dados.map(d => [d[2], din(d[1])])));
}
function linha(a) {
  const W = 960, H = 230, l = 46, b = 24, t = 12, d = a.px, vs = d.map(p => p[1]), tk = escala(Math.min(...vs), Math.max(...vs)), y0 = tk[0], y1 = tk.at(-1);
  const X = i => l + i / (d.length - 1) * (W - l - 62), Y = x => t + (y1 - x) / (y1 - y0) * (H - t - b), g = v('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Cotação semanal de ' + a.t });
  for (const k of tk) g.append(v('line', { x1: l, x2: W - 62, y1: Y(k), y2: Y(k), stroke: 'var(--lin)' }), v('text', { x: l - 8, y: Y(k) + 4, 'text-anchor': 'end' }, nf(k, tk[1] - tk[0] < 1 ? 1 : 0)));
  d.forEach((p, i) => { if (i && p[0].slice(0, 4) !== d[i - 1][0].slice(0, 4)) g.append(v('text', { x: X(i), y: H - 6, 'text-anchor': 'middle' }, p[0].slice(0, 4))); });
  const n = d.length - 1; g.append(v('path', { d: 'M' + d.map((p, i) => X(i).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('L'), fill: 'none', stroke: 'var(--az)', 'stroke-width': 2, 'stroke-linejoin': 'round' }),
    v('circle', { cx: X(n), cy: Y(vs[n]), r: 4, fill: 'var(--az)', stroke: 'var(--sup)', 'stroke-width': 2 }), v('text', { x: X(n) + 9, y: Y(vs[n]) + 4, class: 'val' }, 'R$ ' + nf(vs[n], 2)));
  const m = v('line', { y1: t, y2: H - b, stroke: 'var(--eixo)', visibility: 'hidden' }), hit = v('rect', { x: l, y: t, width: W - l - 62, height: H - t - b, fill: 'transparent' }); g.append(m, hit);
  hit.addEventListener('pointermove', e => { const r = g.getBoundingClientRect(), i = Math.max(0, Math.min(n, Math.round(((e.clientX - r.left) / r.width * W - l) / (W - l - 62) * n))); m.setAttribute('x1', X(i)); m.setAttribute('x2', X(i)); m.setAttribute('visibility', 'visible'); mostra(e, 'R$ ' + nf(d[i][1], 2), 'Semana de ' + dt(d[i][0])); });
  hit.addEventListener('pointerleave', () => { some(); m.setAttribute('visibility', 'hidden'); });
  const fimAno = d.filter((p, i) => i === n || p[0].slice(0, 4) !== d[i + 1][0].slice(0, 4));
  return h('section', { class: 'gr' }, h('h3', {}, 'Cotação em 5 anos'), h('p', { class: 'sub' }, 'Fechamento semanal em reais. O preço não entra na nota.'), g, tabelaNum(['Fim de', 'Cotação'], fimAno.map(p => [dt(p[0]), 'R$ ' + nf(p[1], 2)])));
}
function mini(a) { const x = [...a.anos.map(y => y[1]), a.m.lucro12], W = 110, H = 30, mx = Math.max(0, ...x), mn = Math.min(0, ...x), Y = k => 1 + (mx - k) / ((mx - mn) || 1) * (H - 2), w = W / x.length, g = v('svg', { width: W, height: H, role: 'img', 'aria-label': 'Lucro anual de ' + din(x[0]) + ' para ' + din(x.at(-1)) });
  x.forEach((k, i) => g.append(v('rect', { x: i * w + 1, width: Math.max(1, w - 2), y: Math.min(Y(k), Y(0)), height: Math.max(1, Math.abs(Y(k) - Y(0))), fill: k < 0 ? 'var(--ruim)' : 'var(--az)', rx: 1 }))); return g; }

const HIST = ['estreia', 'aporte', 'polemica', 'prejuizo'];
const unid = { estreia: x => x ? x.slice(0, 4) : 'sem data', aporte: pc, polemica: x => x || 'nada grave',  roe: pc, roic: pc, cagr: pc, queda: pc, divida: xs, liquidez: din, historico: x => nf(x, 0) + ' anos', prejuizo: x => nf(x, 0), tri: x => nf(x, 0) + ' de 8', recorrente: x => x ? nf(x, 0) + ' fora do padrão' : 'nenhum' };
const valor = r => r.na && r.id !== 'recorrente' ? 'não se aplica' : unid[r.id](r.valor);
const motivo = a => a.av.falhas.map(r => r.id === 'recorrente' ? `Sem ganhos fora do padrão, ROE ${pc(a.m.roeAj)}${a.m.fin ? '' : ' e ROIC ' + pc(a.m.roicAj)}` : ({ estreia: 'Estreou na bolsa em', aporte: 'Dinheiro novo de acionistas, sobre o patrimônio', polemica: 'Polêmica', historico: 'Poucos anos de balanço', prejuizo: 'Anos de prejuízo em 10', cagr: 'Crescimento do lucro ao ano', queda: 'Maior queda do lucro anual', tri: 'Trimestres em alta', roe: 'ROE', roic: 'ROIC', divida: 'Dívida líquida/EBITDA', liquidez: 'Pouca negociação por dia' })[r.id] + ': ' + valor(r)).join('; ');
const nota = a => h('span', { class: 'nota' }, h('i', { 'aria-hidden': 'true' }, h('b', { style: `width:${a.av.nota}%` })), nf(a.av.nota));
const COL = [['Ação', a => a.t, a => [h('button', { class: 'tk', 'aria-haspopup': 'dialog' }, a.t), h('span', { class: 'nm' }, nome(a))]], ['Setor', a => a.setor, a => a.setor, 'e st'], ['Nota', a => a.av.nota, nota], ['Lucro anual', a => a.m.lucro12, mini], ['Lucro ao ano, 5 anos', a => a.m.cagr, a => pc(a.m.cagr)],
  ['ROE', a => a.m.roe, a => pc(a.m.roe)], ['ROIC', a => a.m.roic, a => a.m.fin ? '–' : pc(a.m.roic)], ['Dív. líq./EBITDA', a => a.m.dl, a => a.m.fin ? '–' : xs(a.m.dl)], ['Na bolsa desde', a => a.m.estreia, a => (a.m.estreia || '–').slice(0, 4)]];
const FALTA = ['O que falta', a => a.av.falhas.length, a => a.av.aprovada ? [h('span', { class: 'ok' }, a.av.ressalva ? '✓ Passa com ressalva. ' : '✓ Passa em tudo'), a.av.ressalva ? motivo(a) : ''] : motivo(a), 'e q'];
function tabela(lista, cols, ord) {
  const cx = h('div', { class: 'cx' }); let o = ord || null;
  const des = () => { const ls = o ? lista.slice().sort((a, b) => { const f = cols[o[0]][1], x = f(a), y = f(b); if (x == null) return 1; if (y == null) return -1; return (typeof x === 'string' ? x.localeCompare(y) : x - y) * o[1]; }) : lista;
    cx.replaceChildren(h('table', {}, h('thead', {}, h('tr', {}, cols.map((c, i) => h('th', { class: c[3], 'aria-sort': o?.[0] === i ? (o[1] > 0 ? 'ascending' : 'descending') : false }, h('button', { tabindex: 0, onclick: () => { o = [i, o?.[0] === i ? -o[1] : typeof cols[i][1](lista[0]) === 'string' ? 1 : -1]; des(); } }, c[0] + (o?.[0] === i ? (o[1] > 0 ? ' ↑' : ' ↓') : '')))))),
      h('tbody', {}, ls.map(a => h('tr', { class: 'cl', onclick: () => abrir(a.t) }, cols.map(c => h('td', { class: c[3] }, c[2](a)))))))); };
  if (lista.length) des(); else cx.append(h('p', { style: 'padding:20px;margin:0' }, 'Nenhuma ação com esses critérios.')); return cx;
}

function abrir(t) {
  const a = L.find(x => x.t === t), m = a.m, c = D.conf?.[t], n = NT.itens[t], d = $('#ficha');
  const al = []; if (!m.fin && m.roic > P.roic && m.roicBruto <= P.roic) al.push(`O ROIC cai para ${pc(m.roicBruto)} quando o caixa não é descontado, que é a conta do Investidor10.`);
  for (const q of m.atipicos) al.push(`O ${triN(q[0])} teve lucro de ${din(q[1])}, contra ${din(q[2])} num trimestre típico. Pode ser ganho que não se repete.`);
  if (a.av.ressalva) al.push(`Passa com ressalva, porque a nota alta compensa uma falha: ${motivo(a)}.`);
  if (m.grave) al.push(m.grave + '.');
  const pol = D.polemicas?.[t];
  const nums = [['Cotação', 'R$ ' + nf(a.preco, 2)], ['Valor de mercado', din(m.valor)], ['Lucro em 12 meses', din(m.lucro12)], ['ROE', pc(m.roe)], ...(m.fin ? [] : [['ROIC', pc(m.roic)], ['Dívida líq./EBITDA', xs(m.dl)]]), ['Margem líquida', pc(m.margem)], ['P/L', nf(a.pl)], ['Dividendos', pc(a.dy)], ['Negociação por dia', din(m.liq)]];
  const conf = [['ROE', pc(m.roe), pc(a.fund.roe), pc(c?.roe)], ...(m.fin ? [] : [['ROIC', pc(m.roic), pc(a.fund.roic), pc(c?.roic)], ['Dívida líq./EBITDA', xs(m.dl), '–', xs(c?.dl)]])];
  const tri = a.tri.slice(-16), anos = a.anos.map(x => [x[0].slice(0, 4), x[1], 'Ano até ' + dt(x[0])]); if (!a.anos.length || m.ref > a.anos.at(-1)[0]) anos.push(['12m', m.lucro12, '12 meses até ' + dt(m.ref)]);
  d.replaceChildren(...[h('div', { class: 'topo' }, h('div', {}, h('h2', { id: 'ficha-t' }, `${a.t} · ${nome(a)}`), h('p', { class: 'sub' }, `${a.setor}. Balanço de ${dt(m.ref)}. Nota ${nf(a.av.nota)} de 100.`)), h('button', { class: 'bt', onclick: () => d.close() }, 'Fechar')),
    al.length ? h('div', { class: 'aviso' }, al.map(x => h('div', {}, '⚠ ' + x))) : null,
    n ? h('p', {}, n[0] + ' ', h('a', { href: n[2], target: '_blank', rel: 'noopener noreferrer' }, 'Fonte: ' + n[1]), h('span', { class: 'sub' }, `, consultada em ${NT.data}.`)) : null,
    pol ? h('p', {}, h('strong', {}, 'Polêmicas: '), pol.texto + ' ', h('a', { href: pol.url, target: '_blank', rel: 'noopener noreferrer' }, 'Fonte: ' + pol.fonte), '.') : h('p', { class: 'sub' }, 'Polêmicas: só a checagem automática foi feita (recuperação judicial e processos da CVM). Não pesquisei notícias desta empresa.'),
    h('dl', { class: 'nums' }, nums.map(x => h('div', {}, h('dt', {}, x[0]), h('dd', {}, x[1])))),
    h('div', { class: 'duas' }, barras('Lucro anual', 'Lucro dos acionistas da empresa', anos), barras('Lucro por trimestre', 'Últimos 4 anos', tri.map(q => [triN(q[0]), q[1], triN(q[0])]))),
    a.px?.length > 10 ? linha(a) : null,
    h('div', { class: 'duas' }, h('section', {}, h('h3', {}, 'Suas regras'), h('ul', { class: 'regras' }, a.av.regras.map(r => h('li', {}, h('span', { class: r.ok ? 'ok' : 'no', 'aria-label': r.ok ? 'Passa' : 'Não passa' }, r.na ? '–' : r.ok ? '✓' : '✕'), r.nome, h('b', {}, valor(r)))))),
      h('section', {}, h('h3', {}, 'De onde vem a nota'), h('ul', { class: 'regras' }, Object.entries(a.av.partes).map(([k, [x, mx]]) => h('li', {}, h('span', {}, '•'), { lucro: 'Lucro consistente e crescente', rentabilidade: 'ROE e ROIC', tradicao: 'Tradição e tamanho', divida: 'Dívida baixa', trimestres: 'Trimestres em alta' }[k], h('b', {}, x == null ? 'não se aplica' : `${nf(x)} de ${mx}`)))), m.fin ? h('p', { class: 'sub' }, 'Sem o critério de dívida, a soma é convertida para a escala de 100.') : null, h('h3', { style: 'margin-top:24px' }, 'Conferência entre fontes'), h('div', { class: 'cx' }, h('table', {}, h('tr', {}, ['', 'Radar (CVM)', 'Fundamentus', 'Investidor10'].map(x => h('th', {}, x))), conf.map(l => h('tr', {}, l.map(x => h('td', {}, x)))))), h('p', { class: 'sub' }, 'O ROIC varia porque cada site calcula de um jeito. A conta do Radar segue a que a WEG divulga.')))].filter(Boolean));
  d.showModal(); d.scrollTop = 0;
}
$('#ficha').addEventListener('click', e => { if (e.target === $('#ficha')) $('#ficha').close(); }); $('#ficha').addEventListener('close', some);

const T = {
  Ranking() {
    const n = cart.dentro.length, dias = Object.keys(D.hist).sort(), ant = dias.at(-2), hj = D.hist[D.dia], idade = Math.floor((Date.now() - new Date(D.gerado)) / 864e5);
    const ent = ant ? hj.filter(x => !D.hist[ant].includes(x)) : [], sai = ant ? D.hist[ant].filter(x => !hj.includes(x)) : [];
    const usados = new Set(cart.dentro.map(a => a.setor)), comp = []; for (const a of L) if (!a.av.aprovada && a.av.falhas.length === 1 && !HIST.includes(a.av.falhas[0].id) && a.m.liq >= P.liquidez && !usados.has(a.setor)) { usados.add(a.setor); comp.push(a); }
    const cort = L.filter(a => !a.av.aprovada && a.av.falhas.every(f => HIST.includes(f.id)));
    return [idade >= 5 ? h('p', { class: 'aviso' }, `⚠ Dados de ${idade} dias atrás.${location.protocol === 'file:' ? ' Feche e abra pelo "Abrir Radar.cmd" para atualizar.' : ''}`) : null,
      mudou() ? h('p', { class: 'aviso' }, '⚠ Você mudou os limites na aba Regras. O ranking usa os seus novos valores.') : null,
      h('h1', {}, n ? `${ok.length} ${ok.length === 1 ? 'ação passa' : 'ações passam'} nas suas regras` : 'Nenhuma ação passa nas suas regras'),
      h('p', { class: 'sub' }, `Atualizado em ${dt(D.dia)}. De ${D.on} ações ON negociadas na B3, ${D.analisadas} têm balanço recente na CVM e foram testadas.`),
      ant ? h('p', {}, ent.length || sai.length ? `Desde ${dt(ant)}: ${ent.length ? 'entraram ' + ent.join(', ') : 'ninguém entrou'}; ${sai.length ? 'saíram ' + sai.join(', ') : 'ninguém saiu'}.` : `Sem entradas nem saídas desde ${dt(ant)}.`) : null,
      h('h2', {}, `Uma por setor: ${n} ${n === 1 ? 'ação' : 'ações'}`), h('p', { class: 'sub' }, 'Clique em uma ação para ver gráficos, regras e fontes.'), tabela(cart.dentro, COL),
      cart.dentro.some(a => a.av.ressalva) ? h('p', {}, h('strong', {}, 'Passam com ressalva: '), cart.dentro.filter(a => a.av.ressalva).map(a => `${a.t} (${motivo(a)})`).join('; ') + `. A nota acima de ${P.tolera} compensa uma única falha em crescimento, queda ou trimestres.`) : null,
      n && n < 10 ? h('p', {}, `Você quer de 10 a 15 ativos, mas só ${n} setores têm ação que passa hoje. O Radar não afrouxa as regras para completar. As mais próximas em outros setores estão logo abaixo.`) : null,
      cart.fora.length ? [h('h2', {}, 'Passam, mas repetem risco'), tabela(cart.fora.map(x => x[0]), [COL[0], COL[1], COL[2], COL[3], ['Por que ficou fora', () => 0, a => cart.fora.find(x => x[0].t === a.t)[1], 'e q']])] : null,
      comp.length ? [h('h2', {}, 'Falta uma regra'), h('p', { class: 'sub' }, 'A melhor de cada setor que ainda não está na lista. Não estão aprovadas.'), tabela(comp, [COL[0], COL[1], COL[2], COL[3], FALTA])] : null,
      cort.length ? [h('h2', {}, 'Cortadas pelo histórico'), h('p', { class: 'sub' }, 'Têm bons números, mas estrearam há pouco na bolsa, receberam muito dinheiro novo, tiveram prejuízo ou têm polêmica grave.'), tabela(cort, [COL[0], COL[1], COL[2], COL[3], ['Por que foi cortada', () => 0, motivo, 'e q']])] : null].flat();
  },
  'Todas as ações'() {
    let q = '', s = '', f = ''; const alvo = h('div'), sets = [...new Set(L.map(a => a.setor))].sort((a, b) => a.localeCompare(b));
    const des = () => { const ls = L.filter(a => (!q || (a.t + ' ' + a.nome).toLowerCase().includes(q)) && (!s || a.setor === s) && (f === '' || (f === '0' ? a.av.aprovada : a.av.falhas.length <= +f))); alvo.replaceChildren(h('p', { class: 'sub' }, `${ls.length} ações`), tabela(ls, [...COL.slice(0, 3), ...COL.slice(3), FALTA])); }; des();
    return [h('h1', {}, 'Todas as ações testadas'), h('p', { class: 'sub' }, 'Procure qualquer ação ON e veja em que regra ela para.'), h('div', { class: 'filtros' },
      h('input', { type: 'search', placeholder: 'Código ou nome', 'aria-label': 'Código ou nome', oninput: e => { q = e.target.value.toLowerCase().trim(); des(); } }),
      h('select', { 'aria-label': 'Setor', onchange: e => { s = e.target.value; des(); } }, h('option', { value: '' }, 'Todos os setores'), sets.map(x => h('option', { value: x }, x))),
      h('select', { 'aria-label': 'Resultado', onchange: e => { f = e.target.value; des(); } }, [['', 'Qualquer resultado'], ['0', 'Passam em tudo'], ['1', 'Falta até 1 regra'], ['2', 'Faltam até 2 regras']].map(x => h('option', { value: x[0] }, x[1])))), alvo];
  },
  Diversificação() {
    const g = ok.filter(a => a.px).slice(0, 15);
    return [h('h1', {}, 'Quais ações andam juntas'), h('p', { class: 'sub' }, 'Correlação das variações semanais nos últimos 2 anos. Perto de 1, as duas sobem e caem juntas, e ter ambas quase não diversifica. Acima de 0,80, o Radar mantém só a de maior nota.'),
      h('div', { class: 'cx mx' }, h('table', {}, h('tr', {}, h('th', {}, ''), g.map(a => h('th', { style: 'text-align:center' }, a.t))), g.map(a => h('tr', {}, h('td', {}, h('strong', {}, a.t)), g.map(b => { if (a === b) return h('td', { class: 'sub' }, '–'); const c = S.correlacao(a, b); return h('td', { style: `background:rgba(var(--corr),${Math.max(0, c || 0) ** 2 * .55})` }, c == null ? '–' : c > .8 ? h('strong', {}, nf(c, 2)) : nf(c, 2)); })))))];
  },
  Regras() {
    const res = h('p', { 'aria-live': 'polite' }), upd = () => { calc(); res.replaceChildren(h('strong', {}, `${ok.length} ações passam: `), ok.map(a => a.t).join(', ') || 'nenhuma'); try { localStorage.setItem('regras-mudadas', JSON.stringify(Object.fromEntries(Object.entries(P).filter(([k, x]) => x !== S.PADRAO[k])))); } catch {} };
    const C = [['estreia', 'Na bolsa desde antes de', 2005, 2026, 1, x => String(x)], ['aporte', 'Dinheiro novo de acionistas, máximo em 5 anos*', 0, 100, 5, x => nf(x, 0) + '%'], ['tolera', 'Nota que compensa uma falha*', 50, 100, 1, x => nf(x, 0)], ['roe', 'ROE mínimo', 5, 40, 1, x => nf(x, 0) + '%'], ['roic', 'ROIC mínimo', 5, 40, 1, x => nf(x, 0) + '%'], ['divida', 'Dívida líquida/EBITDA máxima', 0, 5, .1, x => nf(x) + 'x'], ['cagr', 'Crescimento mínimo do lucro ao ano*', 0, 30, 1, x => nf(x, 0) + '%'], ['queda', 'Maior queda aceita no lucro anual*', 0, 60, 1, x => nf(x, 0) + '%'], ['tri', 'Trimestres em alta, dos últimos 8*', 0, 8, 1, x => nf(x, 0)], ['liquidez', 'Negociação mínima por dia*', 0, 2e7, 5e5, din]];
    const box = h('div'), mont = () => box.replaceChildren(...C.map(([k, r, mn, mx, st, f]) => { const o = h('output', {}, f(P[k])); return h('label', { class: 'ctl' }, r, h('input', { type: 'range', min: mn, max: mx, step: st, value: P[k], oninput: e => { P[k] = +e.target.value; o.textContent = f(P[k]); upd(); } }), o); })); mont(); upd();
    return [h('h1', {}, 'Ajuste as regras'), h('p', { class: 'sub' }, 'Os limites sem asterisco são os que você definiu. Os com asterisco são a minha tradução em números de "lucro consistente, sem quebras".'), box, h('p', { style: 'margin-top:16px' }, h('button', { class: 'bt', onclick: () => { P = { ...S.PADRAO }; mont(); upd(); } }, 'Voltar aos valores originais')), res,
      h('h2', {}, 'Como a nota é formada'), h('p', {}, 'Vai de 0 a 100. Preço, P/L e dividendos não entram.'), h('ul', {}, ['Lucro, 40 pontos: 14 pela regularidade da subida ano a ano, 13 por não ter quedas e 13 pelo ritmo de crescimento (máximo em 25% ao ano).', 'ROE e ROIC, 30 pontos: 15 para cada um, de 5% (zero) a 35% (máximo).', 'Tradição e tamanho, 15 pontos: 5 pelo tempo de bolsa (máximo em 20 anos), 5 pela proporção de anos em que o lucro subiu e 5 pelo valor de mercado (máximo em R$ 100 bi).', 'Dívida, 10 pontos: máximo sem dívida líquida, zero em 3,5x o EBITDA.', 'Trimestres, 5 pontos: quantos dos últimos 8 superaram o mesmo trimestre do ano anterior.', 'Bancos e seguradoras não têm nota de dívida, e o ROE vale os 30 pontos inteiros. A soma é convertida para a escala de 100.'].map(x => h('li', {}, x))), h('p', {}, 'As regras decidem quem entra, e a nota decide a ordem. Uma nota alta compensa no máximo uma falha, e só em crescimento, queda do lucro ou trimestres. Histórico, ROE, ROIC e dívida são obrigatórios.'),
      h('h2', {}, 'Como cada número é calculado'), h('ul', {}, ['ROE: lucro de 12 meses dividido pelo patrimônio dos acionistas.', 'ROIC: lucro operacional depois de impostos, dividido por patrimônio mais dívida menos caixa. É a conta próxima da que a WEG divulga (33,2% no 3T26).', 'Dívida: empréstimos e debêntures menos caixa e aplicações. Aluguéis podem ficar fora, conforme a empresa declara.', 'Bancos e seguradoras não são testados em ROIC nem em dívida, porque esses números não fazem sentido para eles.', 'Trimestre fora do padrão: lucro acima de 2,5 vezes a mediana dos 8 anteriores. A regra refaz ROE e ROIC sem o excesso.', 'Dinheiro novo: aumentos de capital e emissões de ações que aparecem no fluxo de caixa dos últimos 5 anos, divididos pelo patrimônio atual. Lucro transformado em capital não conta.', 'Polêmicas: recuperação judicial e empresas acusadas em processos da CVM são checadas a cada atualização. Notícias foram pesquisadas à mão em 28/12/2026, só para as finalistas.', 'Só entram códigos com final 3. Units, como BPAC11, TAEE11 e ALUP11, e preferenciais ficam de fora.'].map(x => h('li', {}, x))),
      h('h2', {}, 'Fontes'), h('ul', {}, [['CVM, balanços oficiais', 'https://dados.cvm.gov.br'], ['Fundamentus, preços e múltiplos', 'https://www.fundamentus.com.br/resultado.php'], ['Investidor10, conferência dos finalistas', 'https://investidor10.com.br'], ['brapi, setores', 'https://brapi.dev'], ['Yahoo Finance, histórico de cotações', 'https://finance.yahoo.com']].map(x => h('li', {}, h('a', { href: x[1], target: '_blank', rel: 'noopener noreferrer' }, x[0])))),
      D.semDados.length ? h('p', { class: 'sub' }, `Sem balanço recente ou completo na CVM, por isso não testadas: ${D.semDados.join(', ')}.`) : null, D.avisos.length ? h('p', { class: 'sub' }, 'Avisos da última atualização: ' + D.avisos.join('; ') + '.') : null];
  },
};
let atual = 'Ranking';
function ir(k) { atual = k; $('#abas').replaceChildren(...Object.keys(T).map(x => h('button', { role: 'tab', 'aria-selected': String(x === k), onclick: () => ir(x) }, x))); app.replaceChildren(...T[k]().flat().filter(Boolean)); scrollTo(0, 0); }
ir(atual);
})();
