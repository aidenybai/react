/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/** tla-ts leaves out `TextDecoder`. This one decodes ASCII, which is what `@jridgewell/sourcemap-codec` writes. */
class AsciiDecoder {
  decode(bytes) {
    let text = '';
    for (const byte of bytes) text += String.fromCharCode(byte);
    return text;
  }
}
Object.defineProperty(globalThis, 'TextDecoder', {
  configurable: true,
  writable: true,
  value: AsciiDecoder,
});
