// @mutant react-devtools-shared/src/devtools/views/Components/utils.js :: index = i + 1; => index = i;
// @mutant react-devtools-shared/src/backend/shared/DevToolsReactDispatcher.js :: ).current = value; => ).current = null;
// @mutant react-devtools-shared/src/backend/NativeStyleEditor/resolveBoxStyle.js :: result.left = styleForHorizontal; => void 0;
// @mutant react-devtools-extensions/src/main/debounce.js :: clearTimeout(executionTimeoutId); => void 0;
// @mutant react-devtools-shared/src/devtools/views/useInferredName.js :: !symbolicatedCallSite.ignored => symbolicatedCallSite.ignored
import {createRoot, flushSync, provide, React, world} from '../../src/devtools-react.ts';
import {check} from '../../src/World.ts';
import '../../src/devtools-globals.ts';
import {parseHookPathForEdit} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/Components/utils.js';
import FetchFileWithCachingContext from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/Components/FetchFileWithCachingContext.js';
import useInferredName from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/useInferredName.js';
import resolveBoxStyle from '../../.source/devtools/packages/react-devtools-shared/src/backend/NativeStyleEditor/resolveBoxStyle.js';
import {getDispatcherRef} from '../../.source/devtools/packages/react-devtools-shared/src/backend/shared/DevToolsReactDispatcher.js';
import debounce from '../../.source/devtools/packages/react-devtools-extensions/src/main/debounce.js';
import * as storage from '../../.source/devtools/packages/react-devtools-shared/src/storage.js';

/** Some checks keep state, so they are one action that runs once. */
let isOver = false;
let failure: string | null = null;
export const neverFails = () => failure === null;

/** An edit of a Hook gets the path inside its value, however deep the Hook is in custom Hooks. */
export const findsPaths = (depth: 0 | 1 | 2, key: 'value' | 'a' | 'none', index: 0 | 1) => {
  const inside = key === 'none' ? [] : [key, index];
  const custom = Array.from({length: depth}, () => [index, 'subHooks']).flat();
  const path = (parseHookPathForEdit as any)([...custom, index, 'value', ...inside]);
  check(path.join() === inside.join(), `${path.join()} instead of ${inside.join()}`);
};

/** The box has the sides that the style names. `margin` is for all, and the axes come before a side. */
export const resolvesBoxes = (
  all: 1 | null,
  horizontal: 2 | null,
  vertical: 3 | null,
  left: 4 | null,
  bottom: 5 | null,
) => {
  const box = (resolveBoxStyle as any)('margin', {
    margin: all,
    marginHorizontal: horizontal,
    marginVertical: vertical,
    marginLeft: left,
    marginBottom: bottom,
  });
  if ([all, horizontal, vertical, left, bottom].every(value => value === null)) {
    check(box === null, 'a style without margins has a box');
    return;
  }
  const expected = [
    vertical ?? all ?? 0,
    horizontal ?? all ?? 0,
    vertical ?? bottom ?? all ?? 0,
    horizontal ?? left ?? all ?? 0,
  ];
  const seen = [box.top, box.right, box.bottom, box.left];
  check(seen.join() === expected.join(), `${seen.join()} instead of ${expected.join()}`);
};

/** React before 19 has its dispatcher in another field. Writing to the one changes the other. */
export const translatesDispatchers = (version: 'none' | 'old' | 'new', next: 1 | null) => {
  const field = version === 'old' ? 'current' : 'H';
  const own: Record<string, unknown> = {[field]: null};
  const ref: any = (getDispatcherRef as any)(version === 'none' ? {} : {currentDispatcherRef: own});
  if (version === 'none') {
    check(ref === undefined, 'a renderer without dispatcher has one');
    return;
  }
  ref.H = next;
  check(own[field] === next && ref.H === next, `${version}: ${own[field]}`);
};

/** Without storage, as in a private window, DevTools goes on. */
export const survivesStorage = (area: 'local' | 'session', isBlocked: boolean) => {
  const name = `${area}Storage`;
  const kept = Object.getOwnPropertyDescriptor(globalThis, name)!;
  let text: string | null = null;
  const run = <Value>(value: () => Value): Value => {
    if (isBlocked) throw new Error('SecurityError');
    return value();
  };
  const fake = {
    getItem: () => run(() => text),
    setItem: (_key: string, next: string) => run(() => void (text = next)),
    removeItem: () => run(() => void (text = null)),
  };
  Object.defineProperty(globalThis, name, {...kept, value: fake});
  const {
    [`${name}GetItem`]: get,
    [`${name}SetItem`]: set,
    [`${name}RemoveItem`]: remove,
  } = storage as any;
  set('key', 'text');
  const written = get('key');
  remove('key');
  const removed = get('key');
  Object.defineProperty(globalThis, name, kept);
  check(written === (isBlocked ? null : 'text'), `${name} has ${written}`);
  check(removed === null, `${name} still has ${removed}`);
};

type Frame = 'none' | 'own' | 'library';
class Address {
  readonly href: string;
  constructor(address: string, _base?: string) {
    this.href = address.startsWith('https://') ? address : `https://shop.example/${address}`;
  }
  toString() {
    return this.href;
  }
}
Object.defineProperty(globalThis, 'URL', {configurable: true, writable: true, value: Address});

/** Own code has no map, or one that lists nothing to ignore. */
const readFile = async (address: string) => {
  const kind = address.split('/')[3].split('.')[0];
  if (address.endsWith('.map'))
    return JSON.stringify({
      version: 3,
      sources: [`${kind}-source.js`],
      sourcesContent: [''],
      names: [],
      mappings: 'AAAA,EACA',
      ...(kind === 'library' ? {ignoreList: [0]} : {}),
    });
  return kind === 'library' ? `f();\n//# sourceMappingURL=library.js.map` : 'f();';
};

/**
 * A promise without a name of its own is shown by the function of a library that the code of the
 * user called, or by the user's function if there is none.
 */
export const infersNames = async (first: Frame, second: Frame, third: Frame, name: '' | 'read') => {
  if (isOver || (first === 'none' && second !== 'none')) return;
  if (second === 'none' && third !== 'none') return;
  isOver = true;
  const frames = [first, second, third].filter(frame => frame !== 'none');
  const stack = frames.map((kind, index) => [
    `${kind}${index}`,
    `https://shop.example/${kind}.js`,
    1,
    2,
  ]);
  const root = createRoot();
  let shown = '';
  const Name = () => {
    shown = (useInferredName as any)({awaited: {name, stack}, stack: null});
    return null;
  };
  flushSync(() =>
    root.render(
      provide(
        [[FetchFileWithCachingContext, readFile]],
        React.createElement(React.Suspense, {fallback: null}, React.createElement(Name)),
      ),
    ),
  );
  for (let turn = 0; turn < 8; turn++) {
    for (let job = 0; job < 12; job++) await null;
    world.advance(300);
    world.settle();
  }
  const own = frames.indexOf('own');
  const expected =
    name !== '' || frames.length < 2 || own < 0 ? name : own === 0 ? 'own0' : `library${own - 1}`;
  if (shown !== expected)
    failure = `${frames.join()} of ${JSON.stringify(name)}: ${shown} instead of ${expected}`;
};

/** Of many calls in a row the last one counts, once the caller is quiet. */
export const debounces = (first: 1 | 5 | 10, second: 1 | 5 | 10) => {
  if (isOver) return;
  isOver = true;
  const calls: Array<string> = [];
  const call = (debounce as any)((text: string) => calls.push(`${text} ${world.now}`), 5);
  const expected: Array<string> = [];
  for (const [text, pause] of [
    ['a', first],
    ['b', second],
    ['c', 10],
  ] as const) {
    call(text);
    const end = world.now + pause;
    if (pause >= 5) expected.push(`${text} ${world.now + 5}`);
    while (world.timers.some(({at}) => at <= end)) world.runTimer();
    world.now = end;
  }
  if (calls.join() !== expected.join()) failure = `${calls.join()} instead of ${expected.join()}`;
};
