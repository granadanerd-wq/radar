// Leitor mínimo de ZIP: devolve o conteúdo de um arquivo interno sem extrair nada para o disco.
import fs from 'node:fs';
import zlib from 'node:zlib';
export function openZip(path) {
  const b = fs.readFileSync(path);
  let e = b.length - 22;
  while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('ZIP inválido: ' + path);
  let n = b.readUInt16LE(e + 10), p = b.readUInt32LE(e + 16);
  const files = {};
  while (n--) {
    const m = b.readUInt16LE(p + 10), cs = b.readUInt32LE(p + 20), nl = b.readUInt16LE(p + 28),
      xl = b.readUInt16LE(p + 30), cl = b.readUInt16LE(p + 32), off = b.readUInt32LE(p + 42);
    files[b.toString('latin1', p + 46, p + 46 + nl)] = { m, cs, off };
    p += 46 + nl + xl + cl;
  }
  return {
    names: Object.keys(files),
    text(name) {
      const f = files[name]; if (!f) return null;
      const s = f.off + 30 + b.readUInt16LE(f.off + 26) + b.readUInt16LE(f.off + 28);
      const raw = b.subarray(s, s + f.cs);
      return (f.m === 8 ? zlib.inflateRawSync(raw) : raw).toString('latin1');
    },
  };
}
export function* rows(txt) {
  if (!txt) return;
  let i = txt.indexOf('\n'); const h = txt.slice(0, i).trim().split(';'); i++;
  while (i < txt.length) {
    let j = txt.indexOf('\n', i); if (j < 0) j = txt.length;
    const l = txt.slice(i, j).replace(/\r$/, ''); i = j + 1;
    if (!l) continue;
    const c = l.split(';'), o = {}; for (let k = 0; k < h.length; k++) o[h[k]] = c[k];
    yield o;
  }
}
