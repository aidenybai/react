// @mutant react-devtools-shared/src/devtools/store.js :: parentEndTime > child.endTime ? parentEndTime : child.endTime; => child.endTime;
// @mutant react-devtools-shared/src/devtools/store.js :: return a === root ? -1 : b === root ? 1 : a.endTime - b.endTime; => return a === root ? -1 : b === root ? 1 : 0;
// @mutant react-devtools-shared/src/devtools/store.js :: if (hasRects && (!uniqueSuspendersOnly || child.hasUniqueSuspenders)) { => if (hasRects && child.hasUniqueSuspenders) {
import {check} from '../../src/World.ts';
import {addRoot, createStore, mount, sendOperations} from '../../src/devtools-store.ts';

type Time = 1 | 2 | 3;
/** DevTools keeps the names that it encoded, so a check is an action, and one of them runs. */
let isOver = false;
const isFirst = () => !isOver && (isOver = true);

/** When each boundary has what it waits for. */
type Order = '123' | '132' | '213' | '231' | '312' | '321' | '111';
/** Which boundary contains the next one. */
type Shape = 'nested' | 'siblings' | 'mixed';
/** Which boundaries wait for something of their own. */
type Unique = 'all' | 'second';

const parents: Record<Shape, Record<number, number>> = {
  nested: {2: 1, 3: 2, 4: 3},
  siblings: {2: 1, 3: 1, 4: 1},
  mixed: {2: 1, 3: 2, 4: 2},
};
const ids = [2, 3, 4];
const hasUnique = (unique: Unique, id: number) =>
  unique === 'all' || (unique === 'second' && id === 3);

/** A page with three boundaries. The second one is on the server, and only the last can be empty. */
const create = (shape: Shape, times: ReadonlyArray<Time>, unique: Unique, isEmpty: boolean) => {
  const store = createStore();
  addRoot(store, 1);
  for (const id of ids) mount(store, 1, parents[shape][id], {id, name: 'Suspense'});
  sendOperations(
    store,
    1,
    ['Server'],
    [
      ...[8, 1, 0, 0, 0, -1],
      ...ids.flatMap(id => {
        const size = isEmpty && id === 4 ? 0 : 10_000;
        return [8, id, parents[shape][id], 0, 0, 1, 0, 0, size, size];
      }),
      ...[12, 3],
      ...ids.flatMap((id, index) => [
        id,
        hasUnique(unique, id) ? 1 : 0,
        times[index] * 1000,
        0,
        ...(id === 3 ? [1, 1] : [0]),
      ]),
    ],
  );
  return store;
};

const getPath = (shape: Shape, id: number): Array<number> =>
  id === 1 ? [] : [id, ...getPath(shape, parents[shape][id])];

/** The timeline has each boundary once, when all that it waits for is there, and the page first. */
export const ordersBoundaries = (
  shape: Shape,
  order: Order,
  unique: Unique,
  isUniqueOnly: boolean,
) => {
  if (!isFirst()) return;
  const times = [...order].map(Number) as Array<Time>;
  const store = create(shape, times, unique, false);
  const steps = store.getEndTimeOrDocumentOrderSuspense(isUniqueOnly);
  const expected = ids.filter(id => !isUniqueOnly || hasUnique(unique, id));
  check(steps[0].id === 1, `the first step is ${steps[0].id}`);
  const shown = steps.slice(1);
  check(
    shown.length === expected.length &&
      expected.every(id => shown.some((step: any) => step.id === id)),
    `${expected} are shown as ${shown.map((step: any) => step.id)}`,
  );
  shown.forEach(({id, endTime, environment}: any, index: number) => {
    const path = getPath(shape, id);
    const latest = Math.max(...path.map(ancestor => times[ancestor - 2]));
    check(endTime === latest, `${id} ends at ${endTime}, not ${latest}`);
    check(index === 0 || shown[index - 1].endTime <= endTime, `${id} is out of order`);
    check(environment === (path.includes(3) ? 'Server' : null), `${id} ran in ${environment}`);
    const parent = shown.findIndex((step: any) => step.id === parents[shape][id]);
    check(parent < index, `${id} comes before the boundary around it`);
  });
};

/** A boundary that covers nothing isn't part of what the user sees. */
export const skipsEmpty = (shape: Shape, isUniqueOnly: boolean) => {
  if (!isFirst()) return;
  const store = create(shape, [1, 2, 3], 'all', true);
  const steps = store.getEndTimeOrDocumentOrderSuspense(isUniqueOnly);
  check(steps.map((step: any) => step.id).join() === '1,2,3', 'an empty boundary is shown');
};

/** The breadcrumbs lead to a boundary through all that contain it. */
export const findsLineage = (shape: Shape, id: 2 | 3 | 4) => {
  if (!isFirst()) return;
  const store = create(shape, [1, 2, 3], 'all', false);
  const lineage = store.getSuspenseLineage(id);
  check(lineage.join() === getPath(shape, id).reverse().join(), `${id} is in ${lineage}`);
};
