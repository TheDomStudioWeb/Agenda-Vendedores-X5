// Radar de Usados · datos cifrados
// El repositorio es público: el stock y los precios de las agencias no se publican en claro.
// Se guardan comprimidos y cifrados (AES-256-GCM) como radar/data/<nombre>.enc. La clave vive en
// el secreto X5_DATA_KEY de GitHub y en las propiedades del script de Apps Script, que se la da
// solo a quien ingresó al Hub.
//
//   node radar/scraper/cripto.mjs abrir    → .enc → .json (antes de leer agencias)
//   node radar/scraper/cripto.mjs cerrar   → .json → .enc y borra el .json (antes de guardar)
//
// Sin la clave no hace nada: los datos quedan como estaban (así funcionaba antes).
// Formato del .enc: 12 bytes de IV + texto cifrado + 16 bytes de etiqueta (lo que espera WebCrypto).
import { readFile, writeFile, unlink, access } from 'node:fs/promises';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';

const ARCHIVOS = ['stock', 'novedades', 'revisar', 'cubrir', 'compra'].map(n => `radar/data/${n}`);
const existe = (p) => access(p).then(() => true, () => false);

function clave() {
  const b = Buffer.from(String(process.env.X5_DATA_KEY || '').trim(), 'base64');
  return b.length === 32 ? b : null;
}
export function cifrar(texto, k) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', k, iv);
  const cuerpo = Buffer.concat([c.update(gzipSync(Buffer.from(texto, 'utf8'))), c.final()]);
  return Buffer.concat([iv, cuerpo, c.getAuthTag()]);
}
export function descifrar(buf, k) {
  const iv = buf.subarray(0, 12), tag = buf.subarray(buf.length - 16), cuerpo = buf.subarray(12, buf.length - 16);
  const d = createDecipheriv('aes-256-gcm', k, iv); d.setAuthTag(tag);
  return gunzipSync(Buffer.concat([d.update(cuerpo), d.final()])).toString('utf8');
}

async function main() {
  const modo = process.argv[2], k = clave();
  if (!k) { console.log('Sin X5_DATA_KEY: los datos quedan sin cifrar.'); return; }
  for (const base of ARCHIVOS) {
    const json = base + '.json', enc = base + '.enc';
    if (modo === 'abrir') {
      if (await existe(enc)) { await writeFile(json, descifrar(await readFile(enc), k)); console.log('Abierto', enc); }
    } else if (modo === 'cerrar') {
      if (!(await existe(json))) continue;
      const texto = await readFile(json, 'utf8');
      // Si no cambió, se deja el .enc anterior (cada cifrado sale distinto y ensuciaría el historial)
      let igual = false;
      if (await existe(enc)) { try { igual = descifrar(await readFile(enc), k) === texto; } catch (e) { igual = false; } }
      if (!igual) await writeFile(enc, cifrar(texto, k));
      await unlink(json);
      console.log(igual ? 'Sin cambios' : 'Cifrado', enc);
    } else { console.log('Uso: cripto.mjs abrir|cerrar'); process.exitCode = 1; return; }
  }
}
if (import.meta.url === `file://${process.argv[1]}`) main();
