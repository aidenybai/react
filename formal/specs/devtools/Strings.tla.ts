// @mutant react-devtools-shared/src/utils.js :: charCode2 & 0x3ff) + 0x10000; => charCode2 & 0x3ff);
// @mutant react-devtools-shared/src/utils.js :: for (let i = left; i <= right; i++) { => for (let i = left; i < right; i++) {
import {check} from '../../src/World.ts';
import '../../src/devtools-globals.ts';
import {isSame} from '../../src/devtools-values.ts';
import {
  utfDecodeStringWithRanges,
  utfEncodeString,
} from '../../.source/devtools/packages/react-devtools-shared/src/utils.js';

/** The encoder keeps what it did, so a check is an action, and one of them runs. */
let isOver = false;

/** By name, because tla-ts can't write a message that has the characters themselves. */
const texts = {
  empty: '',
  letters: 'App',
  umlaut: 'ü',
  signs: '漢字',
  emoji: '👩‍🚀 crew',
  zero: '\0',
  lines: 'a\nb',
};
type Text = keyof typeof texts;

/** A lone surrogate is no text, and the only thing that arrives as something else. */
export const namesCrossTheBridge = (one: Text, other: Text) => {
  if (isOver) return;
  isOver = true;
  const table = [one, other].flatMap(text => {
    const encoded = (utfEncodeString as any)(texts[text]);
    return [encoded.length, ...encoded];
  });
  const decoded: Array<string> = [];
  for (let index = 0; index < table.length; index += table[index] + 1)
    decoded.push((utfDecodeStringWithRanges as any)(table, index + 1, index + table[index]));
  check(isSame(decoded, [texts[one], texts[other]]), `${one} and ${other} arrive changed`);
};
