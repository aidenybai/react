/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The stream config of Flight on Node without the buffer of 4096 bytes: each
 * chunk goes to the destination at once, and `write` returns whether it has
 * room. The byte writers of the real configs have checks of their own.
 */
export const scheduleWork = callback => {
  setImmediate(callback);
};
export const scheduleMicrotask = callback => {
  queueMicrotask(callback);
};
export const flushBuffered = destination => {};

let destinationHasCapacity = true;

export const beginWriting = destination => {
  destinationHasCapacity = true;
};
export const writeChunk = (destination, chunk) => {
  if (chunk.length === 0) return;
  const hasCapacity = destination.write(chunk);
  destinationHasCapacity = destinationHasCapacity && hasCapacity;
};
export const writeChunkAndReturn = (destination, chunk) => {
  writeChunk(destination, chunk);
  return destinationHasCapacity;
};
export const completeWriting = destination => {
  destinationHasCapacity = true;
};
export const close = destination => {
  destination.end();
};
export const closeWithError = (destination, error) => {
  destination.destroy(error);
};
export const stringToChunk = content => content;
export const stringToPrecomputedChunk = content => content;
export const typedArrayToBinaryChunk = content => content.slice();
export const byteLengthOfBinaryChunk = chunk => chunk.byteLength;
export const byteLengthOfChunk = chunk => {
  let length = 0;
  for (let i = 0; i < chunk.length; i++) {
    const code = chunk.charCodeAt(i);
    // Each half of a surrogate pair is half of four bytes.
    length += code < 0x80 ? 1 : code < 0x800 || code >> 11 === 27 ? 2 : 3;
  }
  return length;
};
export const readAsDataURL = () => {
  throw new Error('Only Fizz reads blobs as a URL.');
};
export {createFastHashJS as createFastHash} from '../../packages/react-server/src/createFastHashJS.js';
