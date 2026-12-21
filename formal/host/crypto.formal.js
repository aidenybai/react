/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

export function createHmac(_algorithm, key) {
  let acc = String(key);
  return {
    update(data) {
      acc += String(data);
      return this;
    },
    digest() {
      let hash = 0;
      for (let i = 0; i < acc.length; i++) {
        hash = ((hash << 5) - hash + acc.charCodeAt(i)) | 0;
      }
      return (hash >>> 0).toString(16);
    },
  };
}
