/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The part of Node's `crypto` that React uses. React only needs that equal inputs give equal hashes. */
export const createHash = () => {
  let text = '';
  return {
    update(chunk) {
      text += String(chunk);
      return this;
    },
    digest() {
      let hash = 5381;
      for (let index = 0; index < text.length; index++) {
        hash = (hash * 33 + text.charCodeAt(index)) % 4294967296;
      }
      return hash.toString(16);
    },
  };
};
export const createHmac = createHash;

let count = 0;
export const randomUUID = () => `uuid-${count++}`;
export default {createHash, createHmac, randomUUID};
