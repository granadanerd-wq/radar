import fs from 'node:fs';
import zlib from 'node:zlib';
import { workerData as d } from 'node:worker_threads';
import { extrair } from './cvm.mjs';
fs.writeFileSync(d.saida + '.tmp', zlib.gzipSync(JSON.stringify(extrair(d.zip, d.f))));
fs.renameSync(d.saida + '.tmp', d.saida);
