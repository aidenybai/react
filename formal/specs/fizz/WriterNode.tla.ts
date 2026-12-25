// The byte writer of Node, with strings and bytes of every size around its view.
// @mutant react-server/src/ReactServerStreamConfigNode.js :: bytesToWrite = bytesToWrite.subarray(allowableBytes); => bytesToWrite = bytesToWrite.subarray(allowableBytes - 1);
// @mutant react-server/src/ReactServerStreamConfigNode.js :: stringChunk.slice(read), => stringChunk.slice(read + 1),
import * as Config from '../../.source/fizz/packages/react-server/src/ReactServerStreamConfigNode.js';
import {Writer} from './Writer.ts';

const writer = new Writer(Config, 4096);

/** Chunks around the size of a view, and a character of four bytes. */
const texts = ['😀', 'b'.repeat(4093), 'c'.repeat(4096), 'd'.repeat(4097)];

export const write = (index: 0 | 1 | 2 | 3, isPrecomputed: boolean) => {
  // The third one shows what the first two left in the view: a short one is enough.
  if (writer.count === 3 || (writer.count === 2 && index !== 0)) return;
  writer.write(texts[index], isPrecomputed);
};

export const complete = () => writer.complete();

export const sendsWhatItGets = () => writer.problems.length === 0;

/** @refines ./Writer.tla */
export const refinesWriter = () => writer.contract;
