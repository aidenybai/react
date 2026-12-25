// @mutant react-server/src/createFastHashJS.js :: h1 = (h1 << 13) | (h1 >>> 19); => h1 = (h1 << 13) | (h1 >> 19);
// @mutant react-server/src/createFastHashJS.js :: case 2: => case 4:
import {check} from '../../src/World.ts';
import {createFastHashJS} from '../../.source/flight-server-dev/packages/react-server/src/createFastHashJS.js';

/**
 * The hash is MurmurHash3 for 32 bits with the seed 0. Here it is compared with the
 * definition, whose arithmetic is modulo 2^32, for texts whose characters are bytes.
 * Of other characters it only takes the lower byte.
 */
const size = 2n ** 32n;
const rotate = (value: bigint, by: bigint): bigint =>
  ((value * 2n ** by) % size) + value / 2n ** (32n - by);
const mix = (block: bigint): bigint =>
  (rotate((block * 0xcc9e2d51n) % size, 15n) * 0x1b873593n) % size;
const shift = (value: bigint, by: bigint): bigint => value ^ (value / 2n ** by);

const hash = (bytes: ReadonlyArray<number>): bigint => {
  let result = 0n;
  for (let start = 0; start < bytes.length; start += 4) {
    const part = bytes.slice(start, start + 4);
    const block = part.reduceRight((all, byte) => all * 256n + BigInt(byte), 0n);
    result ^= mix(block);
    if (part.length === 4) result = (rotate(result, 13n) * 5n + 0xe6546b64n) % size;
  }
  result = (shift(result ^ BigInt(bytes.length), 16n) * 0x85ebca6bn) % size;
  result = (shift(result, 13n) * 0xc2b2ae35n) % size;
  return shift(result, 16n);
};

type Byte = 0 | 97 | 255;
type Few = 0 | 1 | 2 | 3;
/** Two full blocks at most, and each length of the rest. */
export const matchesTheDefinition = (a: Byte, b: Byte, c: Byte, blocks: 0 | 1 | 2, rest: Few) => {
  const pattern = [a, b, c, 128];
  const bytes = [
    ...Array.from({length: blocks * 4}, (_, index) => pattern[index % 4] ^ (index >> 2)),
    ...pattern.slice(0, rest),
  ];
  const text = String.fromCharCode(...bytes);
  check(BigInt((createFastHashJS as any)(text)) === hash(bytes), 'is MurmurHash3');
  const wide = String.fromCharCode(...bytes.map(byte => byte + 256));
  check(createFastHashJS(wide) === createFastHashJS(text), 'takes the lower byte');
};
