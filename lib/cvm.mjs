// Lê DFP (anual) e ITR (trimestral) da CVM e monta, por CNPJ, fluxos por período e saldos por data.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { Worker } from 'node:worker_threads';
import { openZip, rows } from './zip.mjs';
const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const ESC = { MIL: 1000, UNIDADE: 1 };

function campoDRE(cod, ds) {
  const d = norm(ds);
  if (cod === '3.01') return 'receita';
  if (/^3\.\d\d$/.test(cod) && /antes do resultado financeiro/.test(d)) return 'ebit';
  if (/^3\.\d\d$/.test(cod) && /antes dos tributos/.test(d)) return 'lair';
  if (/^3\.\d\d$/.test(cod) && /^imposto de renda/.test(d)) return 'ir';
  if (/^3\.\d\d$/.test(cod) && /^(lucro|resultado).*(consolidado do periodo|liquido do periodo|prejuizo do periodo)/.test(d)) return 'lucroTotal';
  if (/^3\.\d\d\.01$/.test(cod) && /atribuido a? ?(os )?(socios|acionistas) da empresa controladora/.test(d)) return 'lucroCtrl';
}
function campoBP(cod, ds) {
  const d = norm(ds);
  if (cod === '1') return 'ativo';
  if (cod === '1.01.01' && /caixa/.test(d)) return 'caixa';
  if (cod === '1.01.02' && /aplicac/.test(d)) return 'aplic';
  if (cod === '2.01.04' && /emprest/.test(d)) return 'divCP';
  if (cod === '2.02.01' && /emprest/.test(d)) return 'divLP';
  if (/^2\.\d\d$/.test(cod) && /^patrimonio liquido/.test(d)) return 'plTotal';
  if (/^2\.\d\d\.\d\d$/.test(cod) && /nao controladores/.test(d)) return 'plMin';
}
// Entrada de dinheiro novo de acionistas da própria empresa (não conta reserva virando capital, controlada nem opção de executivo)
function ehAporte(cod, ds, vl) {
  if (!/^6\.03\.\d\d$/.test(cod) || !(vl > 0)) return false;
  const d = norm(ds);
  if (/nao control|minorit|controlad[ao]s?\b|subsidiari|coligad|tesouraria|opcao|opcoes|remuneracao|divida|debenture|emprest|capital de giro|recompra|partes relac/.test(d)) return false;
  return /(aumento|integraliz|aporte|subscri|adiantamento).*capital|(emissao|integralizacao|subscricao|venda|oferta).*acoes|oferta publica/.test(d);
}
// Dividendos e juros sobre capital próprio pagos em dinheiro aos acionistas da própria empresa
function ehProvento(cod, ds, vl) {
  if (!/^6\.03\.\d\d$/.test(cod) || vl > 0) return false;
  const d = norm(ds);
  if (/recebi|nao reclamad|prescrit|emprest|debentur|obrig|subsidiari|por controlad|de controlad|coligad|capital de giro/.test(d)) return false;
  if (/nao control|minorit/.test(d) && !/controladores e (a |aos |os )?(acionistas )?nao/.test(d)) return false;
  return /dividendo|\bjcp\b|\bjscp\b|juros.*capital proprio|proventos/.test(d);
}
// Extrai de um zip só as contas usadas: [cnpj, nome, ref, esc, chave, campo, valor, prioridade]
export function extrair(caminho, f) {
  const z = openZip(caminho), [, tipo, ano] = f.match(/^(dfp|itr)_cia_aberta_(\d+)/), out = [];
  for (const esc of ['con', 'ind']) for (const dem of ['DRE', 'DVA', 'BPA', 'BPP', 'DFC_MI', 'DFC_MD'])
    for (const r of rows(z.text(`${tipo}_cia_aberta_${dem}_${esc}_${ano}.csv`))) {
      const cod = r.CD_CONTA; if (cod.length > 7) continue;
      const campo = dem.startsWith('DFC') ? (ehAporte(cod, r.DS_CONTA, +r.VL_CONTA) ? 'ap' + cod : ehProvento(cod, r.DS_CONTA, +r.VL_CONTA) ? 'pv' + cod : undefined) : dem === 'DRE' ? campoDRE(cod, r.DS_CONTA) : dem === 'DVA'
        ? (cod === '7.04.01' ? 'da' : undefined) : campoBP(cod, r.DS_CONTA);
      if (!campo) continue;
      // prioridade: exercício corrente > comparativo; depois versão mais nova
      const pr = (norm(r.ORDEM_EXERC) === 'ultimo' ? 1000 : 0) + +r.VERSAO;
      out.push([r.CNPJ_CIA, r.DENOM_CIA, r.DT_REFER, esc, r.DT_INI_EXERC ? r.DT_INI_EXERC + '|' + r.DT_FIM_EXERC : r.DT_FIM_EXERC,
        campo, +r.VL_CONTA * (ESC[r.ESCALA_MOEDA] ?? 1), pr]);
    }
  return out;
}
// Processa os zips em paralelo (até 4) e guarda um resumo por arquivo; só relê zip que mudou.
export async function lerCVM(dir, cache) {
  fs.mkdirSync(cache, { recursive: true });
  const zips = fs.readdirSync(dir).filter(f => /^(dfp|itr)_.*\.zip$/.test(f)).sort();
  const fila = zips.filter(f => { const c = `${cache}/${f}.json.gz`; return !fs.existsSync(c) || fs.statSync(c).mtimeMs < fs.statSync(`${dir}/${f}`).mtimeMs; });
  await Promise.all(Array.from({ length: Math.min(4, fila.length) }, async () => {
    for (let f; (f = fila.shift());) await new Promise((ok, no) => {
      const w = new Worker(new URL('./cvm-worker.mjs', import.meta.url), { workerData: { zip: `${dir}/${f}`, f, saida: `${cache}/${f}.json.gz` } });
      w.on('error', no); w.on('exit', c => c ? no(new Error('falha em ' + f)) : ok());
    });
  }));
  const E = {};
  for (const f of fs.readdirSync(cache).filter(f => /^(dfp|itr)_.*\.json\.gz$/.test(f)).sort())
    for (const [cnpj, nome, ref, esc, chave, campo, v, pr] of JSON.parse(zlib.gunzipSync(fs.readFileSync(`${cache}/${f}`)))) {
      const e = E[cnpj] ??= { nome, con: { f: {}, b: {} }, ind: { f: {}, b: {} } };
      if (ref >= (e.ref || '')) { e.ref = ref; e.nome = nome; }
      const alvo = (e[esc][chave.includes('|') ? 'f' : 'b'][chave] ??= {});
      if (!alvo[campo] || alvo[campo][1] < pr) alvo[campo] = [v, pr];
    }
  return E;
}
const meses = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5 / 30.44);
const fimMes = (d, n) => { const x = new Date(d + 'T00:00Z'); return new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1 + n, 0)).toISOString().slice(0, 10); };

// Série trimestral isolada (4º tri = ano − 9 meses), anos fechados e último balanço
export function montar(e) {
  // consolidado se existir e estiver atualizado; senão individual
  const ult = s => Object.keys(s.f).map(k => k.split('|')[1]).sort().pop() || '';
  const usa = ult(e.con) && ult(e.con) >= ult(e.ind).slice(0, 4) ? 'con' : 'ind', s = e[usa];
  const F = Object.entries(s.f).map(([k, v]) => {
    const [ini, fim] = k.split('|'), g = c => v[c]?.[0];
    const ctrl = g('lucroCtrl'), tot = g('lucroTotal');
    return { ini, fim, m: meses(ini, fim), receita: g('receita'), ebit: g('ebit'), lair: g('lair'), ir: g('ir'),
      da: g('da') === undefined ? undefined : Math.abs(g('da')), lucro: ctrl ? ctrl : tot };
  });
  const campos = ['receita', 'ebit', 'lair', 'ir', 'da', 'lucro'], T = {};
  const fins = [...new Set(F.map(x => x.fim))].sort();
  for (const fim of fins) {
    const q = { fim };
    for (const c of campos) {
      const dir = F.find(x => x.fim === fim && x.m === 3 && x[c] !== undefined);
      if (dir) { q[c] = dir[c]; continue; }
      for (const ac of F.filter(x => x.fim === fim && x.m > 3 && x.m <= 12 && x[c] !== undefined)) {
        const ant = F.find(x => x.ini === ac.ini && x.fim === fimMes(fim, -3) && x[c] !== undefined);
        if (ant) { q[c] = ac[c] - ant[c]; break; }
      }
    }
    if (q.lucro !== undefined) T[fim] = q;
  }
  const anos = F.filter(x => x.m === 12 && x.lucro !== undefined).sort((a, b) => a.fim < b.fim ? -1 : 1)
    // ano fechado = exercício social (ignora janelas de 12 meses fora do padrão)
    .filter((x, _, arr) => x.fim.slice(5, 7) === arr[arr.length - 1].fim.slice(5, 7))
    .map(({ fim, receita, ebit, lucro, da }) => ({ fim, receita, ebit, lucro, da }));
  const B = Object.entries(s.b).map(([fim, v]) => { const g = c => v[c]?.[0];
    return { fim, ativo: g('ativo'), caixa: (g('caixa') || 0) + (g('aplic') || 0), divida: (g('divCP') || 0) + (g('divLP') || 0),
      temDivida: v.divCP !== undefined, pl: g('plTotal') === undefined ? undefined : g('plTotal') - (g('plMin') || 0), plTotal: g('plTotal') };
  }).filter(b => b.pl !== undefined).sort((a, b) => a.fim < b.fim ? -1 : 1);
  // Soma só as linhas do documento mais novo: a mesma conta pode mudar de número de um balanço para outro
  const soma = (v, pre) => { const c = Object.keys(v).filter(k => k.startsWith(pre)); if (!c.length) return null; const pr = Math.max(...c.map(k => v[k][1])); return c.reduce((t, k) => t + (v[k][1] === pr ? v[k][0] : 0), 0); };
  // Aportes por exercício fechado, mais o acumulado do exercício em curso
  const aportes = [], fAp = Object.entries(s.f).map(([k, v]) => { const [ini, fim] = k.split('|'); return { ini, fim, m: meses(ini, fim), v: soma(v, 'ap') || 0, pv: soma(v, 'pv') }; });
  const ultAno = anos.at(-1)?.fim || '';
  for (const a of fAp) if (a.v > 0 && a.m === 12) aportes.push([a.fim, a.v]);
  const cur = fAp.filter(a => a.ini > ultAno && a.v > 0).sort((a, b) => a.fim < b.fim ? 1 : -1)[0]; if (cur) aportes.push([cur.fim, cur.v]);
  // Proventos pagos por exercício e nos últimos 12 meses (ano fechado − mesmo período do ano passado + ano em curso)
  const pago = Object.fromEntries(fAp.filter(a => a.m === 12 && a.pv !== null).map(a => [a.fim, -a.pv]));
  const ultT = fins.at(-1), c1 = fAp.filter(a => a.fim === ultT && a.m < 12 && a.pv !== null).sort((a, b) => b.m - a.m)[0], c0 = c1 && fAp.find(a => a.fim === fimMes(ultT, -12) && a.m === c1.m && a.pv !== null);
  const pago12 = pago[ultT] ?? (c1 && c0 && pago[ultAno] !== undefined && fimMes(ultAno, c1.m) === ultT ? Math.max(0, pago[ultAno] + c0.pv - c1.pv) : null);
  return { pago, pago12, aportes, base: usa, tri: Object.values(T).sort((a, b) => a.fim < b.fim ? -1 : 1), anos, bal: B };
}
export { fimMes, norm };
