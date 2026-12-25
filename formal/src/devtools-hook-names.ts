/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** For repros: `parseHookNames` of the published `react-devtools-inline`. Its worker runs right here. */
import './devtools-page.ts';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);

/** Runs the text of a worker right here, and passes messages on in tasks. */
class LocalWorker {
  onmessage: ((event: {data: unknown}) => void) | null = null;
  readonly #listeners: Array<(event: {data: unknown}) => void> = [];
  readonly #receivers: Array<(event: {data: unknown}) => void> = [];
  readonly #scope: any;
  constructor(source: string) {
    this.#scope = {
      postMessage: (data: unknown) =>
        setTimeout(() => {
          this.onmessage?.({data});
          this.#listeners.forEach(listener => listener({data}));
        }, 0),
      addEventListener: (_type: string, listener: (event: {data: unknown}) => void) => {
        this.#receivers.push(listener);
      },
    };
    new Function('self', 'postMessage', 'addEventListener', source)(
      this.#scope,
      this.#scope.postMessage,
      this.#scope.addEventListener,
    );
  }
  addEventListener(_type: string, listener: (event: {data: unknown}) => void) {
    this.#listeners.push(listener);
  }
  dispatchEvent() {}
  postMessage(data: unknown) {
    setTimeout(() => {
      this.#scope.onmessage?.({data});
      this.#receivers.forEach(receiver => receiver({data}));
    }, 0);
  }
}
class LocalBlob {
  readonly text: string;
  constructor(parts: ReadonlyArray<string>) {
    this.text = parts.join('');
  }
}
const createObjectURL = URL.createObjectURL;
Object.assign(globalThis, {Worker: LocalWorker, Blob: LocalBlob});
(URL as any).createObjectURL = (blob: LocalBlob) => blob.text;
export const {parseHookNames} = require('react-devtools-inline/hookNames');
URL.createObjectURL = createObjectURL;
