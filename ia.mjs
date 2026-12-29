// Segunda checagem das oportunidades, feita pela IA no agendamento diário.
//   node ia.mjs lista               mostra as ações que passaram nos números e precisam de checagem
//   node ia.mjs publicar ARQ.json   confere o parecer e envia ao GitHub só o data/ia.json (--teste confere sem gravar nem enviar)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
await import('./site/estrategia.js'); const S = globalThis.Estrategia;
const D = JSON.parse(fs.readFileSync('site/dados.js', 'utf8').replace(/^window\.DADOS=/, '').replace(/;\s*$/, '')), hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const F = 'data/ia.json', local = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F)) : {};
// Refaz a checagem a cada 7 dias ou quando sai balanço novo
const cand = D.acoes.map(a => ({ a, m: S.momento(a, S.avaliar(a.m).aprovada, local) })).filter(x => ['oportunidade', 'pendente', 'barrada'].includes(x.m?.id));
const falta = cand.filter(({ m }) => !m.ia || new Date(hoje) - new Date(m.ia.em) >= 7 * 864e5);
const [, , acao, arq, teste] = process.argv;
if (acao === 'lista') {
  console.log(JSON.stringify({ dia: D.dia, passaramNosNumeros: cand.map(x => x.a.t), checar: falta.map(({ a, m }) => ({ t: a.t, nome: a.nome, setor: a.setor, ref: a.m.ref, preco: a.preco, quedaDesdeTopo: +m.queda.toFixed(1), lucro1ano: +m.cresc.toFixed(1), lucroNoGrafico: Math.round(m.iLucro), precoNoGrafico: Math.round(m.iPreco), lucroPorTrimestreEmMilhoes: a.tri.slice(-8).map(q => [q[0], Math.round(q[1] / 1e6)]), parecerAnterior: local[a.t] || null })) }, null, 1));
} else if (acao === 'publicar') {
  const n = JSON.parse(fs.readFileSync(arq, 'utf8')), erro = m => { console.error('RECUSADO: ' + m); process.exit(1); }, limpo = {};
  const txt = (s, mx, o) => { if (typeof s !== 'string' || s.trim().length < 15 || s.length > mx) erro(`${o} precisa ter de 15 a ${mx} letras`); if (/[<>@]|[A-Z]:[\\/]|\/Users\/|https?:/i.test(s)) erro(`${o} tem link, e-mail, caminho ou código`); return s.trim(); };
  if (!Object.keys(n).length) erro('nenhum parecer no arquivo');
  for (const [t, r] of Object.entries(n)) {
    const c = falta.find(x => x.a.t === t); if (!c) erro(t + ' não está na lista de checagem de hoje');
    if (!['ok', 'reprova'].includes(r.v)) erro(t + ': v precisa ser "ok" ou "reprova"');
    if (!Array.isArray(r.pontos) || r.pontos.length < 2 || r.pontos.length > 5) erro(t + ': use de 2 a 5 pontos');
    const fo = (Array.isArray(r.fontes) ? r.fontes : []).map(([nm, u]) => { const x = new URL(u); if (x.protocol !== 'https:' || x.username || typeof nm !== 'string' || !nm || nm.length > 50) erro(t + ': fonte inválida'); return [nm, x.href]; });
    if (fo.length > 5 || new Set(fo.map(x => new URL(x[1]).hostname)).size < 2) erro(t + ': precisa de 2 a 5 fontes, de pelo menos 2 sites');
    limpo[t] = { ref: c.a.m.ref, em: hoje, v: r.v, resumo: txt(r.resumo, 320, t + ': resumo'), pontos: r.pontos.map(p => txt(p, 340, t + ': ponto')), fontes: fo };
  }
  if (teste === '--teste') { console.log('Conferido, nada foi enviado: ' + Object.keys(limpo).join(', ')); process.exit(0); }
  // Monta o envio à parte, a partir do que está no GitHub: nenhum outro arquivo desta pasta vai junto
  const idx = path.join(os.tmpdir(), 'radar-ia-' + process.pid), env = { ...process.env, GIT_INDEX_FILE: idx, GIT_TERMINAL_PROMPT: '0' }, git = (a, input) => execFileSync('git', a, { env, input, encoding: 'utf8', timeout: 60000 }).trim();
  let ok = false;
  try { for (let i = 0; i < 2 && !ok; i++) {
    git(['fetch', '-q', 'origin', 'main']); const base = git(['rev-parse', 'FETCH_HEAD']); let la = {}; try { la = JSON.parse(git(['show', base + ':' + F])); } catch {}
    const novo = JSON.stringify({ ...la, ...limpo }, null, 1) + '\n', blob = git(['hash-object', '-w', '--stdin'], novo);
    git(['read-tree', base]); git(['update-index', '--add', '--cacheinfo', `100644,${blob},${F}`]);
    const c = git(['commit-tree', git(['write-tree']), '-p', base, '-m', `Checagem da IA: ${Object.keys(limpo).join(', ')}\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`]);
    try { git(['push', '-q', 'origin', c + ':refs/heads/main']); ok = true; fs.writeFileSync(F, novo); console.log('Enviado: ' + c.slice(0, 7)); } catch (e) { if (i) console.error('Falha no envio: ' + String(e.stderr || e.message).slice(0, 300)); }
  } } finally { fs.rmSync(idx, { force: true }); }
  if (!ok) process.exit(1);
} else { console.error('Use: node ia.mjs lista | publicar ARQUIVO.json [--teste]'); process.exit(1); }
