/**
 * The items of a `ReadableStream` arrive in order. On the client, an item that waits for the code
 * of a client component is overtaken by a later item. If the stream closes first, it is lost.
 *
 * `startReadableStream` chains items behind a blocked chunk, but forgets the chain
 * (`previousBlockedChunk = null`) when the first blocked item resolves, also if later ones wait.
 *
 * Known: the open pull request react/react#38286.
 */
import {browser, bundle, server} from '../../src/flight-packages.ts';

const tick = () => new Promise(resolve => setTimeout(resolve, 5));
const ids = ['a', 'b'];
const manifest = Object.fromEntries(
  ids.map(id => [`${id}.js#C`, {id, chunks: [id, id], name: 'C'}]),
);
const references = ids.map(id => server.registerClientReference({}, `${id}.js`, 'C'));
const load = ids.map(id => {
  const {promise, resolve} = Promise.withResolvers<void>();
  bundle.chunks[id] = promise;
  bundle.modules[id] = {C: `component ${id}`};
  return resolve;
});

let source: any;
const items = new ReadableStream({start: controller => void (source = controller)});
const model = await browser.createFromReadableStream(
  server.renderToReadableStream({items}, manifest),
  {},
);
source.enqueue([references[0]]);
await tick();
source.enqueue([references[1]]);
await tick();
load[0]();
await tick();
source.enqueue('last');
await tick();
load[1]();
await tick();
source.close();

const got: Array<string> = [];
for await (const item of model.items) got.push(String(item));
console.log('Sent: component a, component b, last');
console.log('Got: ', got.join(', '));
process.exit(got.join() === 'component a,component b,last' ? 0 : 1);
