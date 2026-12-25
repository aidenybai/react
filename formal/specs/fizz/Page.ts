/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** What `Stream.tla` says about a render: the page of its `Tree`, and what a reader of it sees. */
import {Await, Deferred, h, React, type Render, Throw} from './Fizz.ts';
import {Browser, type BrowserNode} from './Browser.ts';

export type Part = 'shell' | 'outer' | 'inner' | 'sibling';
export type Shown = 'none' | 'fallback' | 'content' | 'client';
export type Data = 'waiting' | 'ready' | 'failed';

export const parts: ReadonlyArray<Part> = ['shell', 'outer', 'inner', 'sibling'];

const find = (nodes: ReadonlyArray<BrowserNode>, id: string): BrowserNode | undefined => {
  for (const node of nodes) {
    if (node.attributes.title === id) return node;
    // The parts of a boundary that isn't shown yet wait in hidden elements.
    if (node.attributes.hidden !== undefined) continue;
    const found = find(node.childNodes, id);
    if (found !== undefined) return found;
  }
  return undefined;
};

/** What the document shows in place of a part, whose elements have its name as `title`. */
export const see = (browser: Browser, part: string): Shown => {
  const nodes = browser.document.childNodes;
  if (find(nodes, part) !== undefined) return 'content';
  const fallback = find(nodes, `${part} fallback`);
  if (fallback === undefined) return 'none';
  let marker = fallback.previousSibling;
  while (marker !== null && marker.nodeType !== 8) marker = marker.previousSibling;
  return marker?.data === '$!' ? 'client' : 'fallback';
};

export interface PageOptions {
  /** Text at the start of the content of a boundary, to make it large. */
  readonly filler?: Partial<Record<Part, string>>;
  /** What the fallback of a boundary waits for. */
  readonly fallbacks?: Partial<Record<Part, Deferred>>;
}

export class Page {
  readonly waits: Record<Part, Deferred> = {
    shell: new Deferred(),
    outer: new Deferred(),
    inner: new Deferred(),
    sibling: new Deferred(),
  };
  readonly data: Record<Part, Data> = {
    shell: 'waiting',
    outer: 'waiting',
    inner: 'waiting',
    sibling: 'waiting',
  };
  isAborted = false;
  shown: Record<Part, Shown> = {shell: 'none', outer: 'none', inner: 'none', sibling: 'none'};
  /** The documents that a browser couldn't make sense of. */
  readonly problems: Array<string> = [];
  render: Render = null as any;
  /** What was sent by earlier renders, such as a prelude. */
  sent = '';
  private seen = '';
  private readonly options: PageOptions;

  constructor(options: PageOptions = {}) {
    this.options = options;
  }

  private content(part: Part, ...children: Array<any>): any {
    return h(
      Await,
      {on: this.waits[part]},
      h('p', {title: part}, this.options.filler?.[part] ?? part, ...children),
    );
  }
  private boundary(part: Part, ...children: Array<any>): any {
    const on = this.options.fallbacks?.[part];
    const fallback = h('i', {title: `${part} fallback`}, on && h(Await, {on}, 'wait'));
    return h(React.Suspense, {fallback}, this.content(part, ...children));
  }
  get element(): any {
    return this.content(
      'shell',
      this.boundary('outer', this.boundary('inner')),
      this.boundary('sibling'),
    );
  }

  settle(part: Part, result: 'ready' | 'failed'): boolean {
    if (this.data[part] !== 'waiting') return false;
    this.data[part] = result;
    if (result === 'ready') this.waits[part].resolve();
    else this.waits[part].reject(new Error(part));
    return true;
  }

  /** Reads what was written since the last call. Call it at the end of each action. */
  look(): void {
    const html = this.sent + this.render.output;
    if (html === this.seen) return;
    this.seen = html;
    const browser = new Browser(html, {eager: true});
    this.problems.push(...browser.problems);
    if (browser.unclosed) this.problems.push('an element is open at the end of a write');
    this.shown = {
      shell: see(browser, 'shell'),
      outer: see(browser, 'outer'),
      inner: see(browser, 'inner'),
      sibling: see(browser, 'sibling'),
    };
  }

  /** The variables of `Stream.tla`. */
  get stream() {
    return {
      parent: [0, 1, 2, 1],
      data: parts.map(part => this.data[part]),
      aborted: this.isAborted,
      calls: {
        shell: this.render.count('onShellReady') > 0,
        all: this.render.count('onAllReady') > 0,
      },
      shown: parts.map(part => this.shown[part]),
      ended: this.render.ended !== 'open',
    };
  }

  /** Each callback runs at most once, and none that reports a broken shell. */
  get isCalledRight(): boolean {
    const {render} = this;
    return (
      render.count('onShellReady') <= 1 &&
      render.count('onAllReady') <= 1 &&
      render.count('onShellError') + render.count('onFatalError') === 0
    );
  }
}

/** How often each instruction is in the document, such as `$RC("B:0","S:0")`. */
export const countInstructions = (html: string): number => {
  const calls = html.match(/\$R[CSXR]\("[^)]*\)/g) ?? [];
  return calls.length - new Set(calls).size;
};

export {Throw};
