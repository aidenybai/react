/**
 * Flight keeps cycles: an object that contains itself arrives as an object that contains itself.
 * A `Set` or a `Map` that contains itself arrives with `null` in that place.
 *
 * `resolveBlockedCycle` answers a reference to a row that is still blocked with the value that the
 * row has so far. For the row of a `Set` that is `null`, and the constructor has copied it when the
 * real value comes.
 *
 * Known: `ReactFlightFuzz-test.js` marks it with a FIXME, and the open pull requests
 * react/react#38284 and react/react#38296 have fixes.
 */
import {client, noModules, server} from '../../src/flight-packages.ts';

const send = (model: unknown): Promise<any> =>
  client.createFromReadableStream(server.renderToReadableStream(model, {}), {
    serverConsumerManifest: noModules,
  });

const object: any = {};
object.self = object;
const set: Set<unknown> = new Set();
set.add(set);

const plain = await send({object});
const model = await send({set});
console.log('An object in itself:', plain.object.self === plain.object);
console.log('A set in itself:    ', model.set.has(model.set), [...model.set]);
process.exit(plain.object.self === plain.object && !model.set.has(model.set) ? 1 : 0);
