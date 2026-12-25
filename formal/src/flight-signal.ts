/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/** The signal of an app, which tells how many listeners it keeps. */
export class CountingSignal {
  aborted = false;
  reason: unknown = undefined;
  private listeners: Array<() => void> = [];

  get count(): number {
    return this.listeners.length;
  }
  addEventListener(_type: 'abort', listener: () => void, options: {signal: AbortSignal}): void {
    if (options.signal.aborted) return;
    this.listeners.push(listener);
    options.signal.addEventListener('abort', () => {
      this.listeners = this.listeners.filter(other => other !== listener);
    });
  }
  /** What `AbortController.abort` does. */
  abort(reason: unknown): void {
    if (this.aborted) return;
    this.aborted = true;
    this.reason = reason;
    const listeners = this.listeners;
    this.listeners = [];
    listeners.forEach(listener => listener());
  }
}
