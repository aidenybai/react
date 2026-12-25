// @mutant react-devtools-shared/src/backend/utils/index.js :: updated[newKey] = updated[oldKey]; => updated[newKey] = null;
// @mutant react-devtools-shared/src/utils.js :: parent[last] = value; => parent[path[0]] = value;
// @mutant react-devtools-shared/src/utils.js :: delete parent[last]; => delete parent[path[0]];
import {check} from '../../src/World.ts';
import '../../src/devtools-globals.ts';
import {
  copyWithDelete,
  copyWithRename,
  copyWithSet,
} from '../../.source/devtools/packages/react-devtools-shared/src/backend/utils/index.js';
import {
  deletePathInObject,
  getInObject,
  renamePathInObject,
  setInObject,
} from '../../.source/devtools/packages/react-devtools-shared/src/utils.js';

/** Places in the value below. A digit is an index of a list. */
type Place = 'a' | 'b' | 'b.0' | 'b.1' | 'b.2' | 'b.1.d' | 'e' | 'e.f' | 'e.f.g';
type Key = 'a' | 'c' | 'z';

const create = (): any => ({a: 1, b: [2, {c: 3, d: 4}, 5], e: {f: {g: null, h: 6}}});
const parse = (place: string): Array<string | number> =>
  place.split('.').map(key => (/^\d$/.test(key) ? Number(key) : key));

/** Every place of a value with what is there, except below `without`. */
const list = (value: any, without: string = '', place: string = ''): Record<string, string> => {
  if (place !== '' && (place === without || place.startsWith(`${without}.`))) return {};
  if (value === null || typeof value !== 'object') return {[place]: String(value)};
  const entries = Object.keys(value).map(key =>
    list(value[key], without, place === '' ? key : `${place}.${key}`),
  );
  return Object.assign({[place]: Array.isArray(value) ? 'list' : 'object'}, ...entries);
};
const same = (one: unknown, other: unknown, without?: string) =>
  JSON.stringify(sort(list(one, without))) === JSON.stringify(sort(list(other, without)));
const sort = (places: Record<string, string>) =>
  Object.entries(places).sort(([a], [b]) => (a < b ? -1 : 1));

const edit = (run: (value: any) => unknown): any => {
  const value = create();
  run(value);
  return value;
};

export const sets = (place: Place, isObject: boolean) => {
  const before = create();
  const path = parse(place);
  const next = isObject ? {new: 7} : 7;
  const copy = (copyWithSet as any)(before, path, next);
  check((getInObject as any)(copy, path) === next, `${place} has another value`);
  check(same(copy, before, place), `the edit of ${place} changed another place`);
  check(same(before, create()), 'the props of the last render changed');
  const changed = edit(value => (setInObject as any)(value, path, next));
  check(same(changed, copy), `setInObject(${place}) differs from copyWithSet`);
};

/** Untouched parts keep their identity, so memoized children don't render. */
export const copiesOnlyThePath = (place: Place) => {
  const before = create();
  const copy = (copyWithSet as any)(before, parse(place), 7);
  for (const key of ['b', 'e'] as const)
    check((copy[key] === before[key]) === !place.startsWith(key), `${key} after ${place}`);
};

export const deletes = (place: Place) => {
  const before = create();
  const path = parse(place);
  const copy = (copyWithDelete as any)(before, path);
  const last = path.at(-1);
  const parent = (getInObject as any)(copy, path.slice(0, -1));
  if (typeof last === 'number') {
    const rest = before.b.filter((_: unknown, index: number) => index !== last);
    check(same(parent, rest), `b without ${last} is wrong`);
  } else {
    check(!(last! in parent), `${place} is still there`);
    check(same(copy, before, place), `the removal of ${place} changed another place`);
  }
  check(same(before, create()), 'the props of the last render changed');
  const changed = edit(value => (deletePathInObject as any)(value, path));
  check(same(changed, copy), `deletePathInObject(${place}) differs from copyWithDelete`);
};

/** A name that stays the same deletes the value: see repros/bugs/devtools-rename-same-name.ts. */
export const renames = (place: 'a' | 'b' | 'b.1.d' | 'e.f' | 'e.f.g', name: Key) => {
  const path = parse(place);
  const last = path.at(-1) as string;
  if (last === name) return;
  const target = [...path.slice(0, -1), name];
  const before = create();
  const moved = (getInObject as any)(before, path);
  const copy = (copyWithRename as any)(before, path, target);
  const parent = (getInObject as any)(copy, path.slice(0, -1));
  check((getInObject as any)(copy, target) === moved, `${place} is not at ${name}`);
  check(!(last in parent), `${place} is still there`);
  check(same(before, create()), 'the props of the last render changed');
  const changed = edit(value => (renamePathInObject as any)(value, path, target));
  check(same(changed, copy), `renamePathInObject(${place}) differs from copyWithRename`);
};

/** A path that leads nowhere reads as nothing, and edits of it change nothing. */
export const ignoresMissingPaths = (place: 'x.y' | 'a.x.y' | 'b.7.x' | 'e.f.g.h') => {
  const path = parse(place);
  check((getInObject as any)(create(), path) == null, `${place} has a value`);
  for (const run of [deletePathInObject, setInObject] as Array<any>)
    check(
      same(
        edit(value => run(value, path, 1)),
        create(),
      ),
      `${place} was edited`,
    );
};
