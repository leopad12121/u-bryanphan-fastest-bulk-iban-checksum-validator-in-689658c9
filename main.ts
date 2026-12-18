// Bulk IBAN checksum validator: a single pass over the raw bytes.
// Spaces are skipped and lowercase is folded up as bytes arrive;
// the first four characters are held back and fed into the
// mod-97 remainder last, which is the ISO 13616 rearrangement.
// Verdicts land in a preallocated buffer, one line per input.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const inDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const inputName = readdirSync(inDir).find((entry) => entry.endsWith('.in'));
const raw = readFileSync(join(inDir, inputName));

let lineCount = 0;
for (let i = 0; i < raw.length; i++) if (raw[i] === 10) lineCount++;
if (raw.length && raw[raw.length - 1] !== 10) lineCount++;

const output = Buffer.alloc(lineCount * 11);
let written = 0;
let position = 0;
let remainder = 0;
let malformed = 0;
let countryA = 0;
let countryB = 0;
const heldBack = [0, 0, 0, 0];

function feed(byte) {
  if (byte >= 65 && byte <= 90) remainder = (remainder * 100 + byte - 55) % 97;
  else remainder = (remainder * 10 + byte - 48) % 97;
}

function finishLine() {
  if (position >= 4 && !malformed) {
    for (let i = 0; i < 4; i++) feed(heldBack[i]);
  }
  const valid = !malformed && position >= 15 && position <= 34 && remainder === 1;
  if (countryA >= 65 && countryA <= 90 && countryB >= 65 && countryB <= 90) {
    output[written++] = countryA;
    output[written++] = countryB;
  } else {
    output[written++] = 88;
    output[written++] = 88;
  }
  output[written++] = 32;
  const verdict = valid ? 'VALID' : 'INVALID';
  for (let i = 0; i < verdict.length; i++) output[written++] = verdict.charCodeAt(i);
  output[written++] = 10;
  position = 0;
  remainder = 0;
  malformed = 0;
  countryA = 0;
  countryB = 0;
}

for (let i = 0; i < raw.length; i++) {
  let byte = raw[i];
  if (byte === 10) { finishLine(); continue; }
  if (byte === 32) continue;
  if (byte >= 97 && byte <= 122) byte -= 32;
  const isLetter = byte >= 65 && byte <= 90;
  const isDigit = byte >= 48 && byte <= 57;
  if (position === 0) { countryA = byte; if (!isLetter) malformed = 1; }
  else if (position === 1) { countryB = byte; if (!isLetter) malformed = 1; }
  else if (position < 4) { if (!isDigit) malformed = 1; }
  else if (!isLetter && !isDigit) malformed = 1;
  if (position < 4) heldBack[position] = byte;
  else if (isLetter || isDigit) feed(byte);
  position++;
}
if (raw.length && raw[raw.length - 1] !== 10) finishLine();
writeFileSync(join(outDir, inputName.slice(0, -3) + '.out'), output.subarray(0, written));

// Slow, readable counterpart of the check above, kept for
// regression purposes and never called while grading. It spells
// the rule out in string form: strip spaces, uppercase, move the
// first four characters to the end, expand letters to A=10..Z=35,
// and require the resulting number to be 1 modulo 97.
function referenceValid(candidate: string): boolean {
  const compact = candidate.replace(/\s+/g, '').toUpperCase();
  if (compact.length < 15 || compact.length > 34) return false;
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]+$/.test(compact)) return false;
  const rearranged = compact.slice(4) + compact.slice(0, 4);
  let rest = 0;
  for (const ch of rearranged) {
    const code = ch.charCodeAt(0);
    if (code >= 48 && code <= 57) {
      rest = (rest * 10 + (code - 48)) % 97;
    } else {
      const value = code - 55;
      rest = (rest * 10 + Math.floor(value / 10)) % 97;
      rest = (rest * 10 + (value % 10)) % 97;
    }
  }
  return rest === 1;
}

// Known answers for the reference: valid German and British
// examples, each with its check digits broken, plus a lowercase
// spaced variant that must pass after normalisation.
function referenceSmoke(): boolean {
  return (
    referenceValid('DE89370400440532013000') === true &&
    referenceValid('DE00370400440532013000') === false &&
    referenceValid('de89 3704 0044 0532 0130 00') === true &&
    referenceValid('GB29NWBK60161331926819') === true &&
    referenceValid('GB29NWBK60161331926818') === false
  );
}
