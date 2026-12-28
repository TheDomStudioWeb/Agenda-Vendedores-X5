import { writeFile, mkdir } from 'node:fs/promises';
await mkdir('sondeo/res', { recursive: true }); const log = [];
const U = 'https://script.google.com/macros/s/AKfycbw6ohUpR016N1P1rHk0W3E6PR0FlIoWZdrm2S7Fjf6MWqkwfT5xNb72MT_MobD9yrLLpg/exec?';
for (const q of ['marca=Peugeot&modelo=Partner&desde=2020&hasta=2022', 'marca=Toyota&modelo=Hilux&provincia=Mendoza']) { const r = await fetch(U + q); const t = await r.text();
  try { const d = JSON.parse(t); log.push(q + ' ' + r.headers.get('access-control-allow-origin') + ' ok=' + d.ok + ' autos=' + d.autos?.length + ' ' + JSON.stringify(d.fuentes || d.error)); } catch { log.push(q + ' NO JSON ' + t.slice(-300)); } }
await writeFile('sondeo/res/log.txt', log.join('\n'));
