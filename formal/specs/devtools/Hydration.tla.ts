// @mutant react-devtools-shared/src/hydration.js :: value.type === 'infinity' => value.type === '-infinity'
// @mutant react-devtools-shared/src/hydration.js :: value.type === 'nan' => value.type === ''
// @mutant react-devtools-shared/src/hydration.js :: setInObject(object, path, value); => if (path.length < 2) setInObject(object, path, value);
import {check} from '../../src/World.ts';
import '../../src/devtools-globals.ts';
import {clone, isSame} from '../../src/devtools-values.ts';
import {cleanForBridge} from '../../.source/devtools/packages/react-devtools-shared/src/backend/utils/index.js';
import {hydrateHelper} from '../../.source/devtools/packages/react-devtools-shared/src/backendAPI.js';
import {
  fillInPath,
  meta,
} from '../../.source/devtools/packages/react-devtools-shared/src/hydration.js';
import {getInObject} from '../../.source/devtools/packages/react-devtools-shared/src/utils.js';

type Path = Array<string | number>;
type Leaf = 'one' | 'text' | 'nothing' | 'nan' | 'infinity' | 'minusInfinity' | 'missing' | 'no';
type Shape = 'deep' | 'lists' | 'mixed' | 'long' | 'keys';

const leaves: Record<Leaf, unknown> = {
  one: 1,
  text: 'text',
  nothing: null,
  nan: NaN,
  infinity: Infinity,
  minusInfinity: -Infinity,
  missing: undefined,
  no: false,
};

const create = (shape: Shape, leaf: unknown): Record<string, unknown> => {
  switch (shape) {
    case 'deep':
      return {a: {b: {c: {d: {e: leaf}}}}, f: leaf};
    case 'lists':
      return {a: [[[leaf, [leaf]], {b: [leaf]}], []]};
    case 'mixed':
      return {a: {b: [leaf, {c: leaf}]}, d: [{e: {f: [leaf]}}], g: {}};
    case 'long':
      return {a: Array.from({length: 9}, (_, index) => ({index, leaf}))};
    case 'keys':
      return {
        'a.b': {'': {0: leaf}},
        type: {name: leaf, type: 'nan'},
        name: {size: {type: 'infinity'}},
      };
  }
};

/** The answer of the backend: everything on the way to an inspected path, and its first level. */
const inspect = (value: unknown, path: Path, inspected: ReadonlyArray<Path>): any => {
  const isInspected = (candidate: Path) =>
    inspected.some(
      known =>
        candidate.length <= known.length && candidate.every((key, index) => key === known[index]),
    );
  return clone((cleanForBridge as any)((getInObject as any)(value, path), isInspected, path));
};

const findClosed = (value: any, path: Path = []): Array<Path> => {
  if (value === null || typeof value !== 'object') return [];
  if (value[meta.inspectable]) return [path];
  return Object.keys(value).flatMap(key =>
    findClosed(value[key], [...path, Array.isArray(value) ? Number(key) : key]),
  );
};

/**
 * Props arrive cut off below the first levels. When a user opens the closed parts,
 * in any order, the panel ends up with the value of the component.
 */
export const opensToTheValue = (shape: Shape, leaf: Leaf, order: 0 | 1 | 2) => {
  const props = create(shape, leaves[leaf]);
  const panel = {props: (hydrateHelper as any)(inspect(props, [], [])) as any};
  const inspected: Array<Path> = [];
  for (let step = 0; step < 40; step++) {
    const closed = findClosed(panel.props);
    if (closed.length === 0) {
      check(isSame(panel.props, props), `${shape} with ${leaf} arrives changed`);
      return;
    }
    const path = closed[(order * step) % closed.length];
    inspected.push(path);
    const answer = inspect(props, path, inspected);
    (fillInPath as any)(panel.props, answer, path, (hydrateHelper as any)(answer, path));
  }
  check(false, `${shape} never opens`);
};

/** What was open when the panel asks for all props again stays open. */
export const keepsOpenPaths = (shape: Shape, leaf: Leaf) => {
  const props = create(shape, leaves[leaf]);
  const paths = findClosed((hydrateHelper as any)(inspect(props, [], [])));
  const again = (hydrateHelper as any)(inspect(props, [], paths));
  for (const path of paths) {
    const value = (getInObject as any)(again, path);
    check(value[meta.type] === undefined, `${path.join()} is closed again`);
  }
};

type Special = 'function' | 'symbol' | 'bigint' | 'regexp' | 'map' | 'set' | 'bytes' | 'promise';

const specials: Record<Special, () => unknown> = {
  function: () => function handler() {},
  symbol: () => Symbol('mark'),
  bigint: () => 12n,
  regexp: () => /a/g,
  map: () => new Map([['key', 1]]),
  set: () => new Set([1, 2]),
  bytes: () => new Uint8Array([1, 2]),
  promise: () => Promise.resolve(1),
};

/** A value that can't cross the bridge arrives with its type and a preview, at any depth. */
export const describes = (special: Special, depth: 0 | 1 | 2 | 3) => {
  let value: any = {special: specials[special]()};
  const path: Path = [];
  for (let level = 0; level < depth; level++) {
    value = {inner: value};
    path.unshift('inner');
  }
  path.push('special');
  const panel = (hydrateHelper as any)(inspect(value, [], [path]));
  const shown = (getInObject as any)(panel, path);
  const type = shown[meta.type];
  const expected: Record<Special, string> = {
    function: 'function',
    symbol: 'symbol',
    bigint: 'bigint',
    regexp: 'regexp',
    map: 'iterator',
    set: 'iterator',
    bytes: 'typed_array',
    promise: 'thenable',
  };
  check(type === expected[special], `${special} arrives as ${type}`);
  check(typeof shown[meta.preview_short] === 'string', `${special} has no preview`);
};

/** The backend never changes the props of the page. */
export const leavesPropsAlone = (shape: Shape, leaf: Leaf) => {
  const freeze = (value: any): any => {
    if (value !== null && typeof value === 'object')
      Object.values(Object.freeze(value)).forEach(freeze);
    return value;
  };
  const props = freeze(create(shape, leaves[leaf]));
  inspect(props, [], findClosed((hydrateHelper as any)(inspect(props, [], []))));
};
