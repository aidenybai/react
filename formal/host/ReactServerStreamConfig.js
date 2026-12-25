/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * A stream config whose chunks are strings, for checks of Fizz itself. Each
 * chunk goes to the destination at once, whose `write` returns whether it has
 * room, as in Node. The byte writers of the real configs have checks of their own.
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
export const byteLengthOfChunk = chunk => chunk.length;
export const byteLengthOfBinaryChunk = chunk => chunk.byteLength;
export const typedArrayToBinaryChunk = content => content;
export const readAsDataURL = () => {
  throw new Error('The host has no blobs.');
};
export {createFastHashJS as createFastHash} from '../../packages/react-server/src/createFastHashJS.js';
