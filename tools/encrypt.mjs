// Usage: node tools/encrypt.mjs ireland "your four word passphrase"
// Reads trips/<trip>.private.json, writes trips/<trip>.private.enc.json.
import { readFile, writeFile } from 'node:fs/promises';
import { encrypt, decrypt } from '../crypto.js';

const [trip, pass] = process.argv.slice(2);
if (!trip || !pass) {
  console.error('Usage: node tools/encrypt.mjs <trip> "<passphrase>"');
  process.exit(1);
}
const src = new URL(`../trips/${trip}.private.json`, import.meta.url);
const out = new URL(`../trips/${trip}.private.enc.json`, import.meta.url);

const obj = JSON.parse(await readFile(src, 'utf8'));
const box = await encrypt(obj, pass);
await decrypt(box, pass); // round-trip check
await writeFile(out, JSON.stringify(box) + '\n');
console.log(`Wrote ${out.pathname}`);
