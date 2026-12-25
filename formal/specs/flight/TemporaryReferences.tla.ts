// @mutant react-client/src/ReactFlightTemporaryReferences.js :: set.set(reference, object); => set.set('', object);
import * as ClientSet from '../../.source/flight-client/packages/react-client/src/ReactFlightTemporaryReferences.js';
import * as ServerSet from '../../.source/flight-server/packages/react-server/src/ReactFlightServerTemporaryReferences.js';
import {createResponse} from '../../src/flight-client.ts';
import {decode, encode, type Result} from '../../src/flight-reply.ts';
import {render} from '../../src/flight-server.ts';

/**
 * What a server function can't read, such as a function or an element of the
 * client, goes there and back as a temporary reference: the client gets the very
 * same value again, and the server gets something that it can only pass on.
 */
const callback = () => 'client';
const element = {
  $$typeof: Symbol.for('react.transitional.element'),
  type: 'p',
  props: {},
  key: null,
};
const symbol = Symbol('local');
class Point {
  readonly x = 1;
}
const point = new Point();
const args = [callback, {deep: [element, callback]}, symbol, point, 'text'];
const paths = {
  root: (value: any) => value,
  function: (value: any) => value[0],
  element: (value: any) => value[1].deep[0],
  again: (value: any) => value[1].deep[1],
  object: (value: any) => value[1],
  symbol: (value: any) => value[2],
  instance: (value: any) => value[3],
  text: (value: any) => value[4],
};
type Path = keyof typeof paths;
/** Only these are readable on the server. */
const isReadable = (path: Path) => path === 'root' || path === 'object' || path === 'text';

let path!: Path;
const clientSet = (ClientSet.createTemporaryReferenceSet as any)();
const serverSet = (ServerSet.createTemporaryReferenceSet as any)();
let body: Result | null = null;
let received: Result | null = null;
let isOpaque = true;
let back: any = undefined;
let isBack = false;

export const encodes = () => {
  if (body === null) body = encode(args, clientSet);
};
export const decodes = () => {
  if (body?.state === 'value' && received === null)
    received = decode(body.value, {temporaryReferences: serverSet});
};
export const returns = () => {
  if (received?.state !== 'value' || isBack) return;
  const value = paths[path](received.value);
  if (!isReadable(path)) {
    try {
      void value.other;
      isOpaque = false;
    } catch {
      // It says that the server can't look into it.
    }
  }
  const {text} = render(value, {temporaryReferences: serverSet});
  const response = createResponse({temporaryReferences: clientSet});
  response.row(0).then((result: unknown) => {
    back = result;
    isBack = true;
  });
  response.write(text);
  response.close();
};

export const serverSucceeds = () =>
  body?.state !== 'error' && received?.state !== 'error' && isOpaque;
export const givesTheSameBack = () => !isBack || Object.is(back, paths[path](args));
