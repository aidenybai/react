// @mutant react-server-dom-webpack/src/ReactFlightWebpackReferences.js :: value: this.$$bound ? this.$$bound.concat(args) : args => value: args
import '../../host/web.js';
import * as ESM from '../../.source/flight-esm/packages/react-server-dom-esm/src/ReactFlightESMReferences.js';
import * as Parcel from '../../.source/flight-bundlers/packages/react-server-dom-parcel/src/ReactFlightParcelReferences.js';
import * as Turbopack from '../../.source/flight-bundlers/packages/react-server-dom-turbopack/src/ReactFlightTurbopackReferences.js';
import * as Unbundled from '../../.source/flight-bundlers/packages/react-server-dom-unbundled/src/ReactFlightUnbundledReferences.js';
import * as Webpack from '../../.source/flight-server/packages/react-server-dom-webpack/src/ReactFlightWebpackReferences.js';

/**
 * A server function that is bound in any number of steps keeps its id, collects
 * the arguments in order, and still runs with them. The references of the five
 * bundler packages give the same answers.
 */
const packages: ReadonlyArray<any> = [Webpack, Turbopack, Unbundled, Parcel, ESM];
/** Each step wraps the function again, also without arguments. */
const limit = 3;
let steps = 0;

let bound: Array<number> = [];
let actions = packages.map(({registerServerReference}) =>
  registerServerReference((...values: Array<number>) => values.join(), 'actions.js', 'save'),
);
const original = actions;

export const bind = (count: 0 | 1 | 2) => {
  if (steps === limit) return;
  steps++;
  const args = Array.from({length: count}, (_, index) => bound.length + index + 1);
  bound = [...bound, ...args];
  actions = actions.map(action => action.bind(null, ...args));
};

export const collectsArguments = () =>
  actions.every(
    (action, index) =>
      packages[index].isServerReference(action) &&
      !packages[index].isClientReference(action) &&
      action.$$id === 'actions.js#save' &&
      (action.$$bound ?? []).join() === bound.join() &&
      action(9) === [...bound, 9].join(),
  );
export const originalStays = () =>
  original.every(action => action.$$bound === null && action(9) === '9');

const names = ['name', 'then', 'toJSON', 'Provider', '$$typeof', '$$id', '$$async', 'other'];
/** What a module of a client component gives when a server component reads a property of it. */
const reads = ({createClientModuleProxy}: any): string => {
  const proxy = createClientModuleProxy('client.js');
  return names
    .map(name => {
      try {
        const value = proxy[name];
        return `${name}: ${typeof value} ${
          typeof value === 'function' ? value.$$id : String(value)
        }`;
      } catch (error: any) {
        return `${name}: ${error.message}`;
      }
    })
    .join('\n');
};
const expected = reads(Webpack);
export const proxiesAgree = () =>
  expected.includes('other: function client.js#other') &&
  reads(Turbopack) === expected &&
  reads(Unbundled) === expected;
