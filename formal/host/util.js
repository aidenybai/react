/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The part of Node's `util` that React uses. tla-ts has `encode`, but no `encodeInto`. */
export class TextEncoder {
  encode(text) {
    return new globalThis.TextEncoder().encode(text);
  }
  encodeInto(text, target) {
    let read = 0;
    let written = 0;
    // By code point, so that a surrogate pair stays whole.
    for (const character of text) {
      const bytes = this.encode(character);
      if (written + bytes.length > target.length) break;
      target.set(bytes, written);
      written += bytes.length;
      read += character.length;
    }
    return {read, written};
  }
}
export const TextDecoder = globalThis.TextDecoder;
export default {TextEncoder, TextDecoder};

/** The store of DevTools shows a map with it in the message of an error, which no check reads. */
export const inspect = value => String(value);
