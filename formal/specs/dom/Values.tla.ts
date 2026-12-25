// Small functions of the event system and of the host, alone.
// @mutant react-dom-bindings/src/client/estimateBandwidth.js :: i = j - 1; => void 0;
// @mutant react-dom-bindings/src/client/estimateBandwidth.js :: overlapEndTime < parentEndTime => false
// @mutant react-dom-bindings/src/events/FallbackCompositionState.js :: const sliceTail = end > 1 ? 1 - end : undefined; => const sliceTail = undefined;
// @mutant react-dom-bindings/src/client/ReactDOMUpdatePriority.js :: setCurrentUpdatePriority(previousPriority); => void 0;
// @mutant react-dom-bindings/src/client/ReactDOMSrcObject.js :: URL.revokeObjectURL(url); => void 0;
import {getProblem, law} from '../../src/dom-laws.ts';
import {check} from '../../src/World.ts';
import {act, createRoot, Dom, document, h, window, world} from '../../src/dom.ts';
import estimateBandwidth from '../../.source/dom/packages/react-dom-bindings/src/client/estimateBandwidth.js';
import {setSrcObject} from '../../.source/dom/packages/react-dom-bindings/src/client/ReactDOMSrcObject.js';
import {
  getCurrentUpdatePriority,
  resolveUpdatePriority,
  runWithPriority,
} from '../../.source/dom/packages/react-dom-bindings/src/client/ReactDOMUpdatePriority.js';
import * as Composition from '../../.source/dom/packages/react-dom-bindings/src/events/FallbackCompositionState.js';
import getEventTarget from '../../.source/dom/packages/react-dom-bindings/src/events/getEventTarget.js';

/** All laws hold for all arguments. */
export const holds = () => getProblem() === '';

type Size = 1 | 2 | 5;
type Kind = 'img' | 'script' | 'fetch' | 'cached';

const megabit = 125000;
/** A resource that takes `size` seconds from `start` at `rate` megabits a second. */
const load = (start: number, size: number, rate: number, kind: Kind) => ({
  initiatorType: kind === 'cached' ? 'img' : kind,
  transferSize: kind === 'cached' ? 0 : size * rate * megabit,
  startTime: start * 1000,
  responseEnd: (start + size) * 1000,
  duration: size * 1000,
});
const estimate = (entries: ReadonlyArray<object>, downlink?: number): number => {
  Object.assign(globalThis.performance, {getEntriesByType: () => entries});
  Object.assign(globalThis.navigator, {
    connection: downlink === undefined ? undefined : {downlink},
  });
  return (estimateBandwidth as () => number)();
};

/** Resources one after another at the same rate give the rate, whatever comes between them. */
export const rateOfOne = (rate: Size, first: Size, second: Size, between: Kind) =>
  law(() => {
    const isCounted = between === 'img' || between === 'script';
    const entries = [
      load(0, first, rate, 'img'),
      load(first + 1, 1, isCounted ? rate : 100, between),
      load(first + 3, second, rate, 'script'),
    ];
    check(estimate(entries) === rate, String(estimate(entries)));
  });

/** Two at the same time share the line. */
export const rateOfTwo = (first: Size, second: Size, size: Size) =>
  law(() => {
    const entries = [load(0, size, first, 'img'), load(0, size, second, 'img')];
    check(estimate(entries) === first + second, String(estimate(entries)));
  });

/** Of a longer one only the part at the same time counts, and all of a shorter one. */
export const rateOfAPart = (size: Size, rate: Size) =>
  law(() => {
    const longer = [load(0, size, rate, 'img'), load(0, size * 2, rate, 'img')];
    check(estimate(longer) === 2 * rate, String(estimate(longer)));
    const shorter = [load(0, size * 2, rate, 'img'), load(0, size, rate, 'img')];
    check(estimate(shorter) === 1.5 * rate, String(estimate(shorter)));
  });

export const rateWithoutResources = (downlink: Size) =>
  law(() => {
    check(estimate([load(0, 1, 9, 'fetch'), load(2, 1, 0, 'cached')], downlink) === downlink, '');
    check(estimate([]) === 5, 'not the default');
  });

type Text = '' | 'a' | 'ab' | 'aba' | 'aab';

/** `getData` finds the text that a composition put in, wherever it was put. */
export const findsTheComposition = (
  before: Text,
  at: 0 | 1 | 2 | 3,
  put: 'a' | 'b' | 'xa' | 'あ',
) =>
  law(() => {
    if (at > before.length) return;
    const input = document.createElement('input');
    input.value = before;
    Composition.initialize(input);
    const after = before.slice(0, at) + put + before.slice(at);
    input.value = after;
    const data = (Composition as any).getData();
    // The same letters around it leave more than one place, but not another length.
    const isPart = Array.from(after).some(
      (_, start) =>
        after.slice(0, start) + after.slice(start + data.length) === before &&
        after.startsWith(data, start),
    );
    check(isPart && data.length === put.length, data);
    Composition.reset();
  });

export const removesInAComposition = (before: Text, at: 0 | 1 | 2) =>
  law(() => {
    if (at >= before.length) return;
    const input = document.createElement('input');
    input.value = before;
    Composition.initialize(input);
    input.value = before.slice(0, at) + before.slice(at + 1);
    check((Composition as any).getData() === '', 'a text');
    Composition.reset();
  });

type Priority = 2 | 8 | 32 | 268435456;

/** A priority holds in its call, also in one that throws, and wins over that of the event. */
export const priorityHolds = (outer: Priority, inner: Priority, fails: boolean) =>
  law(() => {
    world.event(() => {
      runWithPriority(outer, () => {
        try {
          runWithPriority(inner, () => {
            check(resolveUpdatePriority() === inner, 'inner');
            if (fails) throw new Error('expected');
          });
        } catch {}
        check(getCurrentUpdatePriority() === outer, 'outer');
      });
    });
    check(getCurrentUpdatePriority() === 0, 'left over');
  });

Object.defineProperty(globalThis, 'URL', {configurable: true, writable: true, value: {}});

/** The URL of an object goes once, when the element has begun to read it. */
export const revokesTheUrl = (tag: 'img' | 'video', end: 'begin' | 'error', times: 1 | 2) =>
  law(() => {
    const urls: Array<string> = [];
    let count = 0;
    Object.assign(globalThis.URL, {
      createObjectURL: () => {
        urls.push(`blob:${++count}`);
        return urls[urls.length - 1];
      },
      revokeObjectURL: (url: string) => {
        const index = urls.indexOf(url);
        check(index >= 0, 'revoked twice');
        urls.splice(index, 1);
      },
    });
    const element = document.createElement(tag);
    for (let time = 1; time <= times; time++) {
      setSrcObject(element, tag, {});
      check(element.getAttribute('src') === `blob:${time}`, 'another source');
      check(urls.length === 1, 'too early or too late');
      const type = end === 'error' ? 'error' : tag === 'img' ? 'load' : 'loadstart';
      element.dispatchEvent(new Dom.Event(type));
      element.dispatchEvent(new Dom.Event(type));
      check(urls.length === 0, 'a leak');
    }
  });

/** The target of an event is an element: that of a text, or of an SVG `use`. */
export const targetIsAnElement = (inText: boolean, hasUse: boolean) =>
  law(() => {
    const element = document.createElement('p');
    const node = inText ? element.appendChild(document.createTextNode('a')) : element;
    const used = Object.assign(document.createElement('i'), {correspondingUseElement: element});
    check((getEventTarget as any)({target: hasUse ? used : node}) === element, 'another target');
    check((getEventTarget as any)({}) === window, 'not the window');
  });

/** A number is in pixels, but for 0 and the properties that have none. */
export const numbersHaveUnits = (
  name: 'width' | 'marginTop' | 'lineHeight' | 'opacity' | 'zIndex' | '--size',
  index: 0 | 1 | 2 | 3 | 4,
) =>
  law(() => {
    const value = [0, 1, -2, '1', '2em'][index];
    const root = createRoot();
    act(() => root.render(h('p', {style: {[name]: value}})));
    const hasUnit = (name === 'width' || name === 'marginTop') && (value === 1 || value === -2);
    const actual = root.container.firstChild.style.getPropertyValue(name);
    check(actual === (hasUnit ? `${value}px` : String(value)), actual);
  });

/** Only a disabled button has no mouse events, whatever browser sends them. */
export const disabledButtonsHaveNoClicks = (
  tag: 'button' | 'input' | 'div',
  isDisabled: boolean,
  type: 'click' | 'mousedown' | 'keydown',
) =>
  law(() => {
    let calls = 0;
    const listen = () => {
      calls++;
    };
    const root = createRoot();
    const props = {disabled: isDisabled, onClick: listen, onMouseDown: listen, onKeyDown: listen};
    act(() => root.render(h(tag, props)));
    const event = new Dom.Event(type, {bubbles: true});
    world.event(() => root.container.firstChild.dispatchEvent(event));
    check(calls === (isDisabled && tag !== 'div' && type !== 'keydown' ? 0 : 1), String(calls));
  });
