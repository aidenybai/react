// @mutant react-cache/src/LRU.js :: last = previous; => last = null;
// @mutant react-cache/src/LRU.js :: next.previous = previous; => ;
// @mutant react-cache/src/LRU.js :: while (size > targetSize && last !== null) { => while (size >= targetSize && last !== null) {
import {world} from '../../src/World.ts';
import {createLRU} from '../../.source/isomorphic-dev/packages/react-cache/src/LRU.js';

interface Entry {
  readonly value: number;
  readonly next: Entry;
  readonly previous: Entry;
}

const most = 4;
let limit = 2;
const lru = createLRU(limit);
const entries: Array<Entry> = [];
let first: Entry | null = null;
let gone: Array<number> = [];
let limits = 0;

export const add = () => {
  if (entries.length === most) return;
  const id = entries.length + 1;
  first = lru.add(id as any, () => void gone.push(id)) as any as Entry;
  entries.push(first);
};

export const access = (index: 0 | 1 | 2 | 3) => {
  if (index >= entries.length || gone.includes(index + 1)) return;
  first = entries[index];
  lru.access(first as any);
};

export const setLimit = (size: 0 | 1 | 2) => {
  if (limits === 2) return;
  limits++;
  limit = size;
  lru.setLimit(size);
};

/** @fair */
export const cleanUp = () => {
  world.runTask();
};

/** The list from the entry that was used last, which no export of `LRU.js` gives. */
const list = (step: 'next' | 'previous') => {
  const ids: Array<number> = [];
  if (first === null || first.next === null) return ids;
  let entry = first;
  do {
    ids.push(entry.value);
    entry = entry[step];
  } while (entry !== first && ids.length <= most);
  return ids;
};

/** Deletes from the end, and links both ways. */
export const linksBothWays = () => {
  const [head, ...rest] = list('previous');
  return (head === undefined ? [] : [head, ...rest.reverse()]).join() === list('next').join();
};

/** @refines ./Lru.tla */
export const refinesLru = () => ({
  order: list('next'),
  made: entries.length,
  gone: new Set(gone),
  limit,
  scheduled: !world.idle,
});
