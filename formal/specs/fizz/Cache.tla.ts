// `cache` in experimental builds: two requests at once, whose components call one cached function in
// the shell and in boundaries. Each request calls it once for each argument, and never sees a value
// or an error of the other.
// @mutant react-server/src/ReactFizzServer.js :: if (request.cache === null) { => if (request.cache === null && (request.cache = globalThis.shared ??= new WeakMap()) === null) {
import * as ReactModule from '../../.source/fizz-experimental/packages/react/src/ReactClient.js';
import * as ServerModule from '../../.source/fizz-experimental/packages/react-server/src/ReactFizzServer.js';
import * as ConfigModule from '../../.source/fizz-experimental/packages/react-dom-bindings/src/server/ReactFizzConfigDOM.js';
import {world} from '../../src/World.ts';
import {createFizz, Deferred} from './createFizz.ts';

const {React, h, Await, Render} = createFizz(ReactModule, ServerModule, ConfigModule);
type User = 'ann' | 'bob';
const users: ReadonlyArray<User> = ['ann', 'bob'];

/** Every call that reached the function, in order. */
const calls: Array<string> = [];
const load = (React as any).cache((key: 'name' | 'broken'): string => {
  calls.push(key);
  if (key === 'broken') throw new Error(`${key} ${calls.length}`);
  return `${key} ${calls.length}`;
});
const Load = ({id}: {id: 'name' | 'broken'}) => {
  try {
    return h('p', null, load(id));
  } catch (error: any) {
    return h('i', null, error.message);
  }
};

const waits = {ann: new Deferred(), bob: new Deferred()};
const renders: Partial<Record<User, InstanceType<typeof Render>>> = {};

export const start = (user: User) => {
  if (renders[user] !== undefined) return;
  const later = h(Await, {on: waits[user]}, h(Load, {id: 'name'}), h(Load, {id: 'broken'}));
  renders[user] = Render.start(
    h('main', null, h(Load, {id: 'name'}), h(React.Suspense, {fallback: 'wait'}, later)),
  );
  renders[user]!.flow();
};
export const settle = (user: User) => {
  if (!waits[user].isSettled) waits[user].resolve();
};
export const run = () => {
  world.runTask();
};

const read = (user: User, key: string): Array<string> =>
  renders[user]?.output.match(new RegExp(`${key} \\d`, 'g')) ?? [];

/** A request shows one value for each argument, wherever it asks. */
export const agreesWithItself = () =>
  users.every(user => ['name', 'broken'].every(key => new Set(read(user, key)).size <= 1));

export const sharesNothing = () =>
  ['name', 'broken'].every(
    key => !read('bob', key).some(value => read('ann', key).includes(value)),
  );

export const callsOnceForEachRequest = () =>
  calls.filter(key => key === 'name').length <= Object.keys(renders).length &&
  calls.filter(key => key === 'broken').length <= Object.keys(renders).length;

export const ends = () =>
  !world.idle ||
  users.every(
    user =>
      renders[user] === undefined ||
      !waits[user].isSettled ||
      (renders[user]!.ended === 'closed' && read(user, 'name').length === 2),
  );
