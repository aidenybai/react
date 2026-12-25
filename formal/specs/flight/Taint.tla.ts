// @mutant react-server/src/ReactFlightServer.js :: throwTaintViolation(tainted); => ;
import '../../host/noFinalizationRegistry.js';
import '../../host/web.js';
import * as References from '../../.source/flight-server-experimental/packages/react-server-dom-webpack/src/ReactFlightWebpackReferences.js';
import * as Server from '../../.source/flight-server-experimental/packages/react-server/src/ReactFlightServer.js';
import * as React from '../../.source/flight-server-experimental/packages/react/src/ReactServer.experimental.js';
import {Destination, world} from '../../src/flight-server.ts';

/**
 * A tainted value in one of 14 places doesn't get to the client: the response
 * has an error with the message of the taint instead. The rest of the
 * response, and an equal value that isn't tainted, arrive.
 */
const {createElement, experimental_taintObjectReference, experimental_taintUniqueValue} =
  React as any;
const secrets = {
  string: 'secret-token',
  bigint: 98765432109876543210n,
  bytes: new Uint8Array([115, 101, 99, 114, 101, 116]),
  object: {password: 'hunter2'},
  list: ['hunter2'],
  map: new Map([['password', 'hunter2']]),
};
type Kind = keyof typeof secrets;
const kinds: Array<Kind> = ['string', 'bigint', 'bytes', 'object', 'list', 'map'];
const lifetime = {};
for (const kind of ['string', 'bigint', 'bytes'] as const)
  experimental_taintUniqueValue(`tainted ${kind}`, lifetime, secrets[kind]);
for (const kind of ['object', 'list', 'map'] as const)
  experimental_taintObjectReference(`tainted ${kind}`, secrets[kind]);

const action = (References.registerServerReference as any)(() => {}, 'module', 'save');
const places = {
  root: (value: unknown) => value,
  property: (value: unknown) => ({deep: {value}}),
  item: (value: unknown) => ['a', value],
  prop: (value: unknown) => createElement('p', {title: value}),
  child: (value: unknown) => createElement('p', null, value),
  setItem: (value: unknown) => new Set([value]),
  mapValue: (value: unknown) => new Map([['key', value]]),
  mapKey: (value: unknown) => new Map([[value, 'value']]),
  promise: (value: unknown) => ({later: Promise.resolve(value)}),
  component: (value: unknown) => createElement(() => createElement('p', {title: value}), null),
  iterator: (value: unknown) => ({items: [value][Symbol.iterator]()}),
  asyncItem: (value: unknown) => ({
    items: (async function* () {
      yield value;
    })(),
  }),
  stream: (value: unknown) => ({
    items: new ReadableStream({
      start(controller) {
        controller.enqueue(value);
        controller.close();
      },
    }),
  }),
  bound: (value: unknown) => ({action: action.bind(null, value)}),
};
const names = Object.keys(places) as Array<keyof typeof places>;

/** The combinations one after the other. */
let index = 0;
let errors: Array<string> = [];
let destination = new Destination();
/** The kind of the current response. */
const current = () => kinds[(index - 1) % kinds.length];
const place = () => names[Math.floor((index - 1) / kinds.length)];
/**
 * For bytes, and for text and numbers in a stream, only the error is awaited.
 * For all others the response has to end.
 */
const awaitsEnd = () =>
  current() !== 'bytes' &&
  !(['asyncItem', 'stream'].includes(place()) && ['string', 'bigint'].includes(current()));
const isSettled = () => destination.isEnded || (!awaitsEnd() && errors.length > 0);
/** @fair */
export const next = () => {
  if (index === names.length * kinds.length || (index > 0 && !isSettled())) return;
  index++;
  errors = [];
  const messages = errors;
  destination = new Destination();
  const request = (Server.createRequest as any)(
    {untainted: 'token', page: places[place()](secrets[current()])},
    {},
    (error: any) => void messages.push(error.message),
  );
  (Server.startWork as any)(request);
  (Server.startFlowing as any)(request, destination);
};
/**
 * The tasks after the microtasks of the source of a stream.
 * @fair
 */
export const run = () => {
  world.runTask();
};

export const neverLeaks = () => {
  const {text} = destination;
  return !['secret-token', '98765432109876543210', 'hunter2', '115 101 99'].some(secret =>
    text.includes(secret),
  );
};
export const saysWhy = () =>
  index === 0 || !isSettled() || errors.join() === `tainted ${current()}`;
/** @eventually */
export const checksAll = () => index === names.length * kinds.length && isSettled();
