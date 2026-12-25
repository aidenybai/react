// @mutant react-dom-bindings/src/server/ReactDOMFlightServerHostDispatcher.js :: const key = 'D|' + href; => const key = 'D|';
import {createResponse} from '../../src/flight-client.ts';
import {createRequest, Destination, pipe, React, world} from '../../src/flight-server.ts';
import ClientInternals from '../../.source/flight-client/packages/shared/ReactDOMSharedInternals.js';
import ServerInternals from '../../.source/flight-server/packages/shared/ReactDOMSharedInternals.js';

/**
 * The resource hints of `react-dom` that a Server Component gives. The client
 * makes the same calls, in the order of the server, each one once, and before
 * it gets the model.
 */
type Hint =
  | 'dns'
  | 'otherDns'
  | 'connect'
  | 'anonymous'
  | 'font'
  | 'image'
  | 'module'
  | 'script'
  | 'style';
const calls: Record<Hint, [method: string, ...args: Array<unknown>]> = {
  dns: ['D', 'https://a'],
  otherDns: ['D', 'https://b'],
  connect: ['C', 'https://a'],
  anonymous: ['C', 'https://a', 'anonymous'],
  font: ['L', 'f.woff', 'font', {type: 'font/woff', nonce: undefined}],
  image: ['L', 'i.png', 'image', {imageSrcSet: 'i.png 2x', imageSizes: '1px'}],
  module: ['m', 'https://a'],
  script: ['X', 'https://a'],
  style: ['S', 'https://a', 'high', {crossOrigin: 'anonymous'}],
};
const limit = 2;

/** What the client did, and what it must have done. */
let log: Array<string> = [];
let expected: Array<string> = [];
let given: Array<Hint> = [];

const show = ([method, ...args]: ReadonlyArray<unknown>) =>
  `${method} ${JSON.stringify(args.filter(arg => arg !== undefined))}`;
const dispatcher: Record<string, (...args: Array<unknown>) => void> = {};
for (const method of ['D', 'C', 'L', 'm', 'X', 'S', 'M'])
  dispatcher[method] = (...args) => void log.push(show([method, ...args]));
(ClientInternals as any).d = dispatcher;

const give = (hint: Hint) => {
  const [method, ...args] = calls[hint];
  (ServerInternals as any).d[method](...args);
};

const render = (hints: ReadonlyArray<Hint>) => {
  const destination = new Destination();
  const Page = () => {
    hints.forEach(give);
    return 'page';
  };
  world.event(() => pipe(createRequest((React as any).createElement(Page, null)), destination));
  world.settle();
  const response = createResponse();
  response.row(0).then((value: unknown) => log.push(`model ${value}`));
  response.write(destination.text);
  response.close();
};

export const hint = (next: Hint) => {
  if (given.length === limit) return;
  given = [...given, next];
  log = [];
  render(given);
  expected = [...[...new Set(given)].map(item => show(calls[item])), 'model page'];
};

export const clientDoesTheSame = () => log.join('\n') === expected.join('\n');
