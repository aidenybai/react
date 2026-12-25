/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * A small browser for the HTML that Fizz writes: a parser, a DOM, timers and
 * the globals that the inline instructions use. The instructions are the real
 * source in `fizz-instruction-set`, or the strings that ship when `code` is set.
 */
import * as Instructions from '../../.source/fizz-text/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInstructionSetShared.js';
import * as Strings from '../../.source/fizz-text/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInstructionSetInlineCodeStrings.js';

type Attributes = Record<string, string>;

export class BrowserNode {
  readonly nodeType: number;
  readonly tagName: string;
  data: string;
  attributes: Attributes = {};
  childNodes: Array<BrowserNode> = [];
  parentNode: BrowserNode | null = null;
  /** `data-*` attributes, as `element.dataset` gives them. */
  dataset: Attributes = {};
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(nodeType: number, tagName: string, data: string) {
    this.nodeType = nodeType;
    this.tagName = tagName;
    this.data = data;
  }
  get firstChild(): BrowserNode | null {
    return this.childNodes[0] ?? null;
  }
  private sibling(offset: number): BrowserNode | null {
    const siblings = this.parentNode?.childNodes;
    return siblings?.[siblings.indexOf(this) + offset] ?? null;
  }
  get nextSibling(): BrowserNode | null {
    return this.sibling(1);
  }
  get previousSibling(): BrowserNode | null {
    return this.sibling(-1);
  }
  get href(): string {
    return this.attributes.href;
  }
  set href(value: string) {
    this.attributes.href = value;
  }
  set rel(value: string) {
    this.attributes.rel = value;
  }
  removeChild(child: BrowserNode): void {
    const index = this.childNodes.indexOf(child);
    if (index === -1) throw new Error('NotFoundError');
    this.childNodes.splice(index, 1);
    child.parentNode = null;
  }
  insertBefore(child: BrowserNode, before: BrowserNode | null): void {
    child.parentNode?.removeChild(child);
    const index = before === null ? this.childNodes.length : this.childNodes.indexOf(before);
    if (index === -1) throw new Error('NotFoundError');
    this.childNodes.splice(index, 0, child);
    child.parentNode = this;
  }
  getAttribute(name: string): string | null {
    if (name.startsWith('data-')) return this.dataset[name.slice(5)] ?? null;
    return this.attributes[name] ?? null;
  }
  setAttribute(name: string, value: string): void {
    if (name.startsWith('data-')) this.dataset[name.slice(5)] = String(value);
    else this.attributes[name] = String(value);
  }
  removeAttribute(name: string): void {
    delete this.attributes[name];
  }
  /** Every element below, in the order of the document. */
  get elements(): Array<BrowserNode> {
    return this.childNodes.flatMap(child =>
      child.nodeType === 1 ? [child, ...child.elements] : [],
    );
  }
  /** Knows `tag`, `[attribute]` and both together. */
  querySelectorAll(selector: string): Array<BrowserNode> {
    const [, tag, attribute] = selector.match(/^(\w*)(?:\[([\w-]+)\])?$/) ?? [];
    return this.elements.filter(
      element =>
        (!tag || element.tagName === tag.toUpperCase()) &&
        (attribute === undefined || element.getAttribute(attribute) !== null),
    );
  }
  remove(): void {
    this.parentNode?.removeChild(this);
  }
  get text(): string {
    return this.nodeType === 3 ? this.data : this.childNodes.map(child => child.text).join('');
  }
}

const VOID_TAGS = ['area', 'base', 'br', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'wbr'];
const RAW_TAGS = ['SCRIPT', 'STYLE'];
const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  '#x27': "'",
};

/** Replaces the character references that React writes, and leaves the others. */
export const decode = (text: string): string =>
  text.replace(/&(amp|lt|gt|quot|#x27);/g, (_, name: string) => ENTITIES[name]);

/** Splits `name="value"` pairs, in the forms that React writes. */
const parseAttributes = (text: string): Attributes => {
  const attributes: Attributes = {};
  for (const match of text.matchAll(/([^\s"'>/=]+)(?:="([^"]*)")?/g)) {
    attributes[match[1]] = decode(match[2] ?? '');
  }
  return attributes;
};

const INSTRUCTION_GLOBALS = ['$RB', '$RC', '$RM', '$RR', '$RS', '$RT', '$RV', '$RX'];
const BROWSER_GLOBALS = ['window', 'document', 'requestAnimationFrame', 'setTimeout', 'matchMedia'];
// A check that looks at a document changes nothing, so the names are there from the start.
for (const name of [...INSTRUCTION_GLOBALS, ...BROWSER_GLOBALS]) {
  (globalThis as any)[name] = (globalThis as any)[name];
}

export interface BrowserOptions {
  /** Runs the strings that ship in place of the source that they are built from. */
  readonly code?: boolean;
  /** Runs timers and frames after each script. Otherwise after the last one. */
  readonly eager?: boolean;
  /** The only browser: its globals stay, for scripts that go on in promises. Timers wait for `tick`. */
  readonly live?: boolean;
  /** Gets each node that the parser adds. */
  readonly onInsert?: (node: BrowserNode) => void;
  /** Gets each script in place of running it. */
  readonly onScript?: (code: string) => void;
}

/** The strings that ship, compiled once: that is most of the time that a check takes. */
const SHIPPED = [
  Strings.markShellTime,
  Strings.clientRenderBoundary,
  Strings.completeBoundary,
  Strings.completeSegment,
].map((string): [string, () => void] => [string, new Function(string) as () => void]);

export class Browser {
  readonly document = new BrowserNode(9, '', '');
  /** What went wrong, such as a script that threw. */
  readonly problems: Array<string> = [];
  private timers: Array<() => void> = [];
  private readonly globals: any = {$RB: [], $RM: new Map()};
  private readonly options: BrowserOptions;
  /** The element that is open at the end of what was parsed. */
  private parent = this.document;

  constructor(html: string, options: BrowserOptions = {}) {
    this.options = options;
    const root = this.document as any;
    root.getElementById = (id: string) =>
      this.document.elements.find(element => element.attributes.id === id) ?? null;
    root.createElement = (type: string) => new BrowserNode(1, type.toUpperCase(), '');
    root.querySelectorAll = () =>
      this.document.elements.filter(
        ({tagName, dataset}) =>
          (tagName === 'LINK' || tagName === 'STYLE') && dataset.precedence !== undefined,
      );
    Object.defineProperty(root, 'head', {
      get: () => this.document.elements.find(element => element.tagName === 'HEAD'),
    });
    const later = (run: () => void) => {
      this.timers.push(run);
      return run;
    };
    Object.assign(this.globals, {
      window: this.globals,
      document: root,
      performance: {now: () => 5000},
      requestAnimationFrame: later,
      setTimeout: later,
      clearTimeout: (timer: unknown) => {
        this.timers = this.timers.filter(other => other !== timer);
      },
      matchMedia: () => ({matches: true}),
      $RC: Instructions.completeBoundary,
      $RS: Instructions.completeSegment,
      $RX: Instructions.clientRenderBoundary,
      $RR: Instructions.completeBoundaryWithStyles,
      $RV: Instructions.revealCompletedBoundaries,
    });
    if (options.live === true) {
      const outer = globalThis as any;
      // The entries of the inline scripts may have put their functions there already.
      for (const name of INSTRUCTION_GLOBALS) {
        if (outer[name] !== undefined) this.globals[name] = outer[name];
      }
      Object.assign(outer, this.globals, {window: outer});
    }
    this.write(html);
    if (options.live !== true) this.runTimers();
  }

  /** Parses more of the document, after what came before. */
  write(html: string): void {
    this.parse(html);
  }

  get isWaiting(): boolean {
    return this.timers.length > 0;
  }
  /** Runs the timers and frames that wait. */
  runTimers(): void {
    for (let timer = this.timers.shift(); timer !== undefined; timer = this.timers.shift()) {
      this.isolate(timer);
    }
  }

  /** Runs `run` with the globals of this browser, and puts the old ones back. */
  private isolate(run: () => void): void {
    if (this.options.live === true) return this.attempt(run);
    const outer = globalThis as any;
    const saved = BROWSER_GLOBALS.map(name => outer[name]);
    const clock = outer.performance;
    for (const name of BROWSER_GLOBALS) outer[name] = this.globals[name];
    outer.performance = this.globals.performance;
    for (const name of INSTRUCTION_GLOBALS) outer[name] = this.shipped[name];
    this.attempt(run);
    BROWSER_GLOBALS.forEach((name, index) => {
      outer[name] = saved[index];
    });
    outer.performance = clock;
    for (const name of INSTRUCTION_GLOBALS) this.shipped[name] = outer[name];
  }

  private attempt(run: () => void): void {
    try {
      run();
    } catch (error: any) {
      this.problems.push(String(error?.message ?? error));
    }
  }

  private execute(code: string): void {
    // React puts the call last, behind the functions that it needs.
    const call = code.match(/\$(RC|RS|RX|RR)\(("(?:[^"\\]|\\.)*"(?:,.*)?)\);?$/s);
    if (call === null) return;
    const args = JSON.parse(`[${call[2]}]`);
    this.isolate(() => this.globals[`$${call[1]}`](...args));
  }

  private readonly shipped: any = {};

  /** Runs the strings in a script, then its call. The globals stay between the scripts of a document. */
  private evaluate(code: string): void {
    let rest = code;
    for (const [string, run] of SHIPPED) {
      if (!rest.includes(string)) continue;
      this.isolate(run);
      rest = rest.replace(string, () => '');
    }
    const call = rest.match(/^;?\$(RC|RS|RX)\(((?:"(?:[^"\\]|\\.)*",?)+)\);?$/s);
    if (call !== null) {
      const args = JSON.parse(`[${call[2]}]`);
      this.isolate(() => (globalThis as any)[`$${call[1]}`](...args));
    } else if (rest !== '') this.problems.push(`a script with other code: ${rest}`);
  }

  private parse(html: string): void {
    let {parent} = this;
    let index = 0;
    const append = (node: BrowserNode) => {
      parent.insertBefore(node, null);
      this.options.onInsert?.(node);
    };
    while (index < html.length) {
      if (html.startsWith('<!--', index)) {
        const end = html.indexOf('-->', index);
        append(new BrowserNode(8, '', html.slice(index + 4, end)));
        index = end + 3;
      } else if (html.startsWith('<!', index)) {
        index = html.indexOf('>', index) + 1;
      } else if (html.startsWith('</', index)) {
        const end = html.indexOf('>', index);
        const tag = html.slice(index + 2, end).toUpperCase();
        if (parent.tagName !== tag) this.problems.push(`</${tag}> closes <${parent.tagName}>`);
        parent = parent.parentNode ?? this.document;
        index = end + 1;
      } else if (html[index] === '<') {
        const match = html.slice(index).match(/^<([^\s/>]+)((?:[^>"]|"[^"]*")*?)(\/?)>/);
        if (match === null) {
          this.problems.push('a tag that does not end');
          break;
        }
        const [all, tag, attributes, isClosed] = match;
        const element = new BrowserNode(1, tag.toUpperCase(), '');
        for (const [name, value] of Object.entries(parseAttributes(attributes))) {
          element.setAttribute(name, value);
        }
        append(element);
        index += all.length;
        if (RAW_TAGS.includes(element.tagName)) {
          // Like a browser: any case, and the name ends the element whatever comes after it.
          const end = index + html.slice(index).search(new RegExp(`</${tag}`, 'i'));
          const code = html.slice(index, end);
          element.insertBefore(new BrowserNode(3, '', code), null);
          index = end + tag.length + 3;
          if (element.tagName === 'SCRIPT') {
            // A script isn't content.
            element.parentNode!.removeChild(element);
            if (this.options.onScript !== undefined)
              this.attempt(() => this.options.onScript!(code));
            else if (this.options.code === true) this.evaluate(code);
            else this.execute(code);
            if (this.options.eager === true) this.runTimers();
          }
        } else if (isClosed === '' && !VOID_TAGS.includes(tag)) {
          parent = element;
        }
      } else {
        const next = html.indexOf('<', index);
        const end = next === -1 ? html.length : next;
        append(new BrowserNode(3, '', decode(html.slice(index, end))));
        index = end;
      }
    }
    this.parent = parent;
  }
  /** Whether an element is still open. */
  get unclosed(): boolean {
    return this.parent !== this.document;
  }
}

export interface ShowOptions {
  /** Keeps the comments of Suspense boundaries. */
  readonly markers?: boolean;
}

/**
 * The document as text. Neighbouring text is joined and the marks of React
 * are left out, so that two documents are equal when a reader sees the same.
 */
export const show = (node: BrowserNode, {markers = false}: ShowOptions = {}): string =>
  node.childNodes
    .map(child => {
      if (child.nodeType === 3) return child.data;
      if (child.nodeType === 8) return markers && child.data !== ' ' ? `<!--${child.data}-->` : '';
      const attributes = [
        ...Object.entries(child.attributes),
        ...Object.entries(child.dataset).map(([name, value]) => [`data-${name}`, value]),
      ]
        .map(([name, value]) => ` ${name}="${value}"`)
        .join('');
      const tag = child.tagName.toLowerCase();
      return `<${tag}${attributes}>${show(child, {markers})}</${tag}>`;
    })
    .join('');
