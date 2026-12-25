/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * One call of `renderToHTML`, whose two parts wait for data. It "does not support streaming or
 * Suspense boundaries", so there are none: repros/undecided/fizz-markup-suspense.ts.
 */
import {world} from '../../src/World.ts';
import {Deferred} from './createFizz.ts';

export type Part = 'first' | 'second';

/** The parts of an AbortSignal that React uses. */
export class Signal {
  aborted = false;
  reason: unknown = undefined;
  private listeners: Array<() => void> = [];
  addEventListener(_: string, listener: () => void): void {
    this.listeners.push(listener);
  }
  removeEventListener(_: string, listener: () => void): void {
    this.listeners = this.listeners.filter(other => other !== listener);
  }
  abort(reason: unknown): void {
    this.aborted = true;
    this.reason = reason;
    for (const listener of [...this.listeners]) listener();
  }
}

export class Markup {
  readonly waits: Record<Part, Deferred> = {first: new Deferred(), second: new Deferred()};
  readonly results: Partial<Record<Part, 'ready' | 'failed'>> = {};
  readonly signal = new Signal();
  /** What the promise and `onError` gave, in order. */
  readonly outcomes: Array<string> = [];
  readonly errors: Array<string> = [];

  constructor(React: any, renderToHTML: any) {
    const {createElement: h} = React;
    const Wait = ({part}: {part: Part}) => React.use(this.waits[part]);
    // `<` and `&` are text, and the marks of hydration aren't there.
    const element = h(
      'main',
      {title: '"a" & <b>'},
      '1 < ',
      h(Wait, {part: 'first'}),
      ' & ',
      h('p', null, h(Wait, {part: 'second'})),
    );
    const promise = world.event(() =>
      renderToHTML(element, {
        signal: this.signal,
        onError: (error: any) => this.errors.push(error.message),
      }),
    );
    promise.then(
      (html: string) => this.outcomes.push(html),
      (error: any) => this.outcomes.push(`threw ${error.message}`),
    );
  }

  settle(part: Part, result: 'ready' | 'failed'): void {
    if (this.results[part] !== undefined) return;
    this.results[part] = result;
    if (result === 'ready') this.waits[part].resolve(part);
    else this.waits[part].reject(new Error(part));
  }
  abort(): void {
    if (!this.signal.aborted) world.event(() => this.signal.abort(new Error('stop')));
  }

  /** Every part has data, whatever it is. */
  get hasAll(): boolean {
    return this.results.first !== undefined && this.results.second !== undefined;
  }
  /** The document as a whole or an error, and nothing in between. */
  get isWellEnded(): boolean {
    const [outcome] = this.outcomes;
    if (outcome === undefined) return true;
    if (this.outcomes.length > 1) return false;
    if (outcome === 'threw stop') return this.signal.aborted;
    if (outcome.startsWith('threw ')) return this.results[outcome.slice(6) as Part] === 'failed';
    return (
      this.results.first === 'ready' &&
      this.results.second === 'ready' &&
      outcome ===
        '<main title="&quot;a&quot; &amp; &lt;b&gt;">1 &lt; first &amp; <p>second</p></main>'
    );
  }
}
