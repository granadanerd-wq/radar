// Regras da estratégia. O mesmo arquivo é usado pelo atualizador (Node) e pelo site.
(() => {
  const PADRAO = { roe: 15, roic: 15, divida: 2.5, cagr: 5, queda: 20, tri: 5, liquidez: 1e6, estreia: 2020, aporte: 10, tolera: 60 };
  const lim = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
  function avaliar(m, p = PADRAO) {
    const R = [];
    const add = (id, nome, valor, ok, na) => R.push({ id, nome, valor, ok: na ? true : !!ok, na: !!na, leve: ['cagr', 'queda', 'tri'].includes(id) });
    add('estreia', `Na bolsa desde antes de ${p.estreia}`, m.estreia, m.estreia && +m.estreia.slice(0, 4) < p.estreia);
    add('aporte', `Dinheiro novo de acionistas até ${p.aporte}% do patrimônio em 5 anos`, m.aportePct, m.aportePct !== null && m.aportePct <= p.aporte);
    add('polemica', 'Sem recuperação judicial, processo na CVM ou escândalo grave', m.grave, !m.grave);
    add('historico', 'Pelo menos 7 anos de balanços', m.nAnos, m.nAnos >= 7);
    add('prejuizo', 'Nenhum prejuízo anual em 10 anos', m.prejuizos, m.prejuizos === 0);
    add('cagr', `Lucro cresce ${p.cagr}% ao ano ou mais (5 anos)`, m.cagr, m.cagr !== null && m.cagr >= p.cagr);
    add('queda', `Maior queda do lucro anual até ${p.queda}%`, m.queda, m.queda !== null && m.queda <= p.queda);
    add('tri', `${p.tri} dos últimos 8 trimestres acima do ano anterior`, m.triAlta, m.triTotal === 8 && m.triAlta >= p.tri);
    add('roe', `ROE acima de ${p.roe}%`, m.roe, m.roe !== null && m.roe > p.roe);
    add('roic', `ROIC acima de ${p.roic}%`, m.roic, m.roic !== null && m.roic > p.roic, m.fin);
    add('divida', `Dívida líquida/EBITDA abaixo de ${String(p.divida).replace('.', ',')}x`, m.dl, m.dl !== null && m.dl < p.divida, m.fin);
    const at = m.atipicos.length;
    add('recorrente', 'ROE e ROIC resistem sem trimestres fora do padrão', at, m.roeAj > p.roe && (m.fin || m.roicAj > p.roic), !at);
    add('liquidez', 'Negociação diária mínima', m.liq, m.liq >= p.liquidez);
    // Pontos: lucro 40, rentabilidade 30, tradição 15, dívida 10, trimestres 5 e governança 5; a soma é convertida para 0–100
    const cons = 14 * (m.r2 || 0) + 13 * (1 - lim(m.queda ?? 100, 0, 40)) + 13 * lim(m.cagr ?? 0, 0, 25);
    const roe = lim(m.roeAj ?? 0, 5, 35), roic = lim(m.roicAj ?? 0, 5, 35);
    const rent = m.fin ? 30 * roe : 15 * (roe + roic);
    const casa = m.estreia ? lim((new Date(m.ref) - new Date(m.estreia)) / 3.156e10, 5, 20) : 0;
    const trad = 5 * casa + 5 * (m.sobeDe ? m.sobe / m.sobeDe : 0) + 5 * lim(Math.log10(m.valor || 1), 9, 11);
    const div = m.fin ? null : 10 * (1 - lim(m.dl ?? 9, 0, 3.5));
    const tri = 5 * (m.triAlta || 0) / 8;
    // Governança é preferência: muda a ordem, mas nunca elimina
    const gov = (m.tag >= 100 ? 3 : 0) + (/^Novo Mercado/.test(m.seg || '') ? 2 : /^Nível 2/.test(m.seg || '') ? 1 : 0);
    const soma = cons + rent + trad + tri + (div ?? 0), max = m.fin ? 90 : 100; // banco e seguradora não têm critério de dívida
    const base = soma / max * 100, nota = (soma + gov) / (max + 5) * 100;
    const falhas = R.filter(r => !r.ok);
    // Nota alta compensa UMA falha nos limites de crescimento, queda ou trimestres; as demais regras são obrigatórias
    const ressalva = falhas.length === 1 && falhas[0].leve && base >= p.tolera; // sem governança, para ela não excluir ninguém
    return { regras: R, falhas, ressalva, aprovada: !falhas.length || ressalva, nota, partes: { lucro: [cons, 40], rentabilidade: [rent, 30], tradicao: [trad, 15], divida: [div, 10], trimestres: [tri, 5], governanca: [gov, 5] } };
  }
  // Correlação dos retornos semanais dos últimos 2 anos
  function correlacao(a, b) {
    if (!a.px || !b.px) return null;
    const B = new Map(b.px), c = a.px.slice(-105).filter(p => B.has(p[0])).map(p => [p[1], B.get(p[0])]);
    if (c.length < 40) return null;
    const r = c.slice(1).map((p, i) => [Math.log(p[0] / c[i][0]), Math.log(p[1] / c[i][1])]), n = r.length;
    const mx = r.reduce((s, x) => s + x[0], 0) / n, my = r.reduce((s, x) => s + x[1], 0) / n;
    let xy = 0, xx = 0, yy = 0; for (const [x, y] of r) { xy += (x - mx) * (y - my); xx += (x - mx) ** 2; yy += (y - my) ** 2; }
    return xy / Math.sqrt(xx * yy);
  }
  // Da maior nota para a menor: uma por setor e nenhuma com correlação alta com outra já escolhida
  function carteira(lista, max = 15, corrMax = 0.8) {
    const dentro = [], fora = [];
    for (const a of lista) {
      if (dentro.length >= max) { fora.push([a, 'limite de ' + max + ' ativos']); continue; }
      const s = dentro.find(x => x.setor === a.setor);
      if (s) { fora.push([a, 'mesmo setor de ' + s.t]); continue; }
      const c = dentro.find(x => (correlacao(a, x) ?? 0) > corrMax);
      if (c) { fora.push([a, 'anda junto com ' + c.t + ' (correlação ' + correlacao(a, c).toFixed(2).replace('.', ',') + ')']); continue; }
      dentro.push(a);
    }
    return { dentro, fora };
  }
  // Momento do preço: não muda a nota nem quem é aprovado. Compara a queda da cotação com o rumo do lucro.
  function momento(a, aprovada, ia) {
    if (!a.px || a.px.length < 45 || a.m.cresc12 == null) return null;
    const p = a.px.slice(-53), hoje = p.at(-1)[1], topo = p.reduce((x, y) => y[1] > x[1] ? y : x), queda = (hoje / topo[1] - 1) * 100, ano = (hoje / p[0][1] - 1) * 100, cresc = a.m.cresc12;
    // Preço típico: mediana de 12 meses. Evita chamar de oportunidade quem só devolveu um salto rápido
    const v12 = p.map(x => x[1]).sort((x, y) => x - y), tipico = (hoje / v12[v12.length >> 1] - 1) * 100;
    let tombo = null; for (let i = 1; i < p.length; i++) { const v = (p[i][1] / p[i - 1][1] - 1) * 100; if (!tombo || v < tombo[1]) tombo = [p[i][0], v]; }
    // Lucro e preço no período do gráfico (cerca de 4 anos), os dois partindo de 100
    const l12 = a.tri.map((q, i) => i < 3 ? null : [q[0], a.tri.slice(i - 3, i + 1).reduce((s, x) => s + x[1], 0)]).filter(Boolean), l0 = l12[0], l1 = l12.at(-1), p0 = l0 && a.px.find(x => x[0] >= l0[0]), val = l12.length > 4 && l0[1] > 0 && l1[1] > 0;
    const iLucro = val ? l1[1] / l0[1] * 100 : null, iPreco = val ? hoje / p0[1] * 100 : null, ritmo = val ? ((l1[1] / l0[1]) ** (4 / (l12.length - 1)) - 1) * 100 : null;
    // Lucro crescente de verdade: 5% ao ano ou mais no período do gráfico e em 5 anos. E o preço precisa ter ficado atrás do lucro
    const firme = ritmo >= 5 && a.m.cagr >= 5, atras = iPreco < iLucro;
    let id = queda <= -9.5 && cresc > 0 && aprovada && !firme ? 'lateral' : queda <= -9.5 && cresc > 0 && aprovada && !atras ? 'caro' : queda <= -19.5 && tipico < 0 && cresc > 0 ? (aprovada ? 'oportunidade' : 'fora') : queda <= -9.5 && cresc > 0 ? 'observar' : queda <= -9.5 ? 'cuidado' : ano > Math.max(cresc, 0) + 30 ? 'esticado' : 'normal';
    // Segunda checagem, feita por IA: só pode segurar um alerta, nunca criar. Vale para o balanço que ela leu e por 30 dias
    const rev = ia?.[a.t], vale = rev && rev.ref === a.m.ref && Date.now() - new Date(rev.em) < 31 * 864e5 ? rev : null;
    if (id === 'oportunidade') id = !vale ? 'pendente' : vale.v === 'reprova' ? 'barrada' : id;
    return { id, ia: vale, iLucro, iPreco, ritmo, firme, atras, queda, tipico, topo, ano, cresc, tombo: tombo[1] <= -15 ? tombo : null };
  }
  // Vezes em que o preço caiu 20% ou mais, abaixo do típico do ano, com o último lucro anual já divulgado (a partir de abril) maior que o anterior
  function alertas(a) {
    const p = a.pxm, L = Object.fromEntries(a.anos.map(x => [+x[0].slice(0, 4), x[1]])), E = []; if (!p) return [];
    for (let i = 11; i < p.length; i++) {
      const [y, m] = p[i][0].split('-').map(Number), b = m >= 4 ? y - 1 : y - 2, v = p.slice(Math.max(0, i - 12), i + 1).map(x => x[1]), o = v.slice().sort((x, z) => x - z), h = p[i][1];
      if (!(L[b - 1] > 0 && L[b] > L[b - 1] && h <= Math.max(...v) * .805 && h < o[o.length >> 1])) continue;
      const u = E.at(-1); if (u && i - u.fim <= 3) u.fim = i; else E.push({ ini: i, fim: i });
    }
    return E.map(e => ({ de: p[e.ini][0], ate: p[e.fim][0], preco: p[e.ini][1], ano: p[e.ini + 12] ? (p[e.ini + 12][1] / p[e.ini][1] - 1) * 100 : null, agora: (p.at(-1)[1] / p[e.ini][1] - 1) * 100 }));
  }
  // Preço justo: P/L de hoje contra o P/L que o mercado costuma pagar pela própria empresa, e projeção conservadora de 4 anos.
  // É só um sinal a mais: não muda nota, aprovação nem alerta.
  const JUSTO = { fora: 'Fora da curva', caindo: 'Barata, mas lucro cai', barrada: 'Barata, mas a IA reprovou', abaixo: 'Abaixo do normal', normal: 'Preço normal', acima: 'Acima do normal' };
  function justo(a, mo, alvo = 20, anos = 4) {
    const l12 = a.m.lucro12; if (!a.pxm || !(a.pl > 0) || !(a.preco > 0) || !(l12 > 0)) return null;
    const L = Object.fromEntries(a.anos.map(x => [+x[0].slice(0, 4), x[1]]));
    // P/L de cada mês = P/L de hoje x (preço do mês / preço de hoje) x (lucro de hoje / último lucro anual já divulgado). Desdobramento não atrapalha: a cotação já vem ajustada
    const v = a.pxm.map(([d, p]) => { const [y, m] = d.split('-').map(Number), l = L[m >= 4 ? y - 1 : y - 2]; return l > 0 ? a.pl * p / a.preco * l12 / l : null; }).filter(x => x > 0).sort((x, y) => x - y);
    if (v.length < 60) return null; // menos de 5 anos não mostra o que é normal
    const q = f => { const i = (v.length - 1) * f, b = Math.floor(i); return v[b] + ((v[b + 1] ?? v[b]) - v[b]) * (i - b); };
    const tipico = q(.5), baixo = q(.25), g = Math.max(0, Math.min(10, (a.m.cagr ?? 0) / 2)), dif = (a.pl / tipico - 1) * 100;
    const cons = ((baixo / a.pl * (1 + g / 100) ** anos) ** (1 / anos) - 1) * 100;
    const id = cons >= alvo ? (!(a.m.cresc12 > 0) ? 'caindo' : mo?.ia?.v === 'reprova' ? 'barrada' : 'fora') : dif <= -10 ? 'abaixo' : dif < 10 ? 'normal' : 'acima';
    return { id, tipico, baixo, dif, g, cons, preco: a.preco * tipico / a.pl, ia: !!mo?.ia, meses: v.length };
  }
  const MOMENTO = { oportunidade: 'Possível oportunidade', pendente: 'Falta a checagem da IA', barrada: 'Reprovada na checagem da IA', lateral: 'Lucro cresce pouco', caro: 'Preço à frente do lucro', fora: 'Caiu, mas não passa nas regras', observar: 'Em observação', cuidado: 'Preço e lucro em queda', esticado: 'Preço esticado', normal: 'Sem alerta' };
  globalThis.Estrategia = { PADRAO, avaliar, carteira, correlacao, momento, alertas, MOMENTO, justo, JUSTO };
})();
