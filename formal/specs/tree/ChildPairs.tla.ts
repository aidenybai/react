// @mutant react-reconciler/src/ReactChildFiber.js :: if (oldIndex < lastPlacedIndex) { => if (oldIndex <= lastPlacedIndex - 2) {
// @mutant react-reconciler/src/ReactChildFiber.js :: existingChildren.set(existingChild.index, existingChild); => existingChildren.set(existingChild.index + 1, existingChild);
import {createRoot, flushSync, React, show, world, type HostNode} from '../../src/tree.ts';
import {check} from '../../src/World.ts';

/**
 * Every list of two children becomes every other one. A child keeps its state
 * exactly when its key, or its index without one, and its type stay the same.
 */
const A = ({value}: {value: string}) => React.createElement('a', {value});
const B = ({value}: {value: string}) => React.createElement('b', {value});

type Slot = 'none' | 'text' | 'A' | 'Ak' | 'Bk' | 'Aj' | '<Ak>k';

/** What a slot renders. Its position and `now` make each render differ. */
const make = (slot: Slot, now: string): unknown => {
  switch (slot) {
    case 'none':
      return null;
    case 'text':
      return now;
    case 'A':
      return React.createElement(A, {value: now});
    case 'Ak':
      return React.createElement(A, {key: 'k', value: now});
    case 'Bk':
      return React.createElement(B, {key: 'k', value: now});
    case 'Aj':
      return React.createElement(A, {key: 'j', value: now});
    case '<Ak>k':
      return React.createElement(
        React.Fragment,
        {key: 'k'},
        React.createElement(A, {value: now}),
        now,
      );
  }
};

/** The nodes of a slot, each with the identity that keeps its state: the keys or indexes, and the types. */
const expect = (
  slot: Slot,
  index: number,
  now: string,
): Array<{text: string; identity: string}> => {
  switch (slot) {
    case 'none':
      return [];
    case 'text':
      return [{text: `[${now}]`, identity: `${index} text`}];
    case 'A':
      return [{text: `<a ${now}></a>`, identity: `${index} A`}];
    case 'Ak':
      return [{text: `<a ${now}></a>`, identity: 'k A'}];
    case 'Bk':
      return [{text: `<b ${now}></b>`, identity: 'k B'}];
    case 'Aj':
      return [{text: `<a ${now}></a>`, identity: 'j A'}];
    case '<Ak>k':
      return [
        {text: `<a ${now}></a>`, identity: 'k fragment 0 A'},
        {text: `[${now}]`, identity: 'k fragment 1 text'},
      ];
  }
};

const isValid = (slots: ReadonlyArray<Slot>) =>
  slots.filter(slot => slot.endsWith('k')).length <= 1 &&
  slots.filter(slot => slot === 'Aj').length <= 1;

const root = createRoot();
let before: ReadonlyArray<Slot> | null = null;
let nodes: ReadonlyArray<HostNode> = [];
let isDone = false;

const render = (slots: ReadonlyArray<Slot>, now: string) => {
  flushSync(() => root.render(slots.map((slot, index) => make(slot, `${now}${index}`))));
  world.settle();
};
const expectAll = (slots: ReadonlyArray<Slot>, now: string) =>
  slots.flatMap((slot, index) => expect(slot, index, `${now}${index}`));

/** Mounts the first list, then turns it into the second. */
export const turn = (first: Slot, second: Slot) => {
  const slots = [first, second];
  if (isDone || !isValid(slots)) return;
  if (before === null) {
    render(slots, 'x');
    before = slots;
    nodes = [...root.container.children];
    return;
  }
  const old = expectAll(before, 'x');
  const expected = expectAll(slots, 'y');
  render(slots, 'y');
  const shown = root.container.children;
  check(
    shown.map(show).join() === expected.map(({text}) => text).join(),
    `${before} to ${slots} shows ${shown.map(show)}`,
  );
  expected.forEach(({identity}, index) => {
    const was = old.findIndex(other => other.identity === identity);
    check(
      was === -1 ? !nodes.includes(shown[index]) : nodes[was] === shown[index],
      `${before} to ${slots} keeps the wrong state at ${index}`,
    );
  });
  isDone = true;
};

export const nothingIsLeft = () => world.idle;
