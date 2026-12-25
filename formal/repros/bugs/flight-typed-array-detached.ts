/**
 * A typed array in a model arrives with its contents. When a row of a byte stream ends the same
 * network chunk, or is cut by its end, the typed array is empty on the client.
 *
 * `processBinaryChunk` gives the last bytes of a chunk to the stream without a copy, since "no more
 * parsing will access this buffer". The stream detaches the buffer, and typed arrays of earlier
 * rows in the chunk are views of it.
 *
 * Known: react/react#37937 described it and was closed without a merge.
 */
import {client, noModules, server} from '../../src/flight-packages.ts';

const bytes = new ReadableStream({
  type: 'bytes',
  start(controller) {
    controller.enqueue(new Uint8Array([9, 9, 9]));
    controller.close();
  },
});
const wire: Array<number> = [];
for await (const part of server.renderToReadableStream(
  {array: new Uint8Array([1, 2, 3, 4, 5]), bytes},
  {},
)) {
  wire.push(...part);
}

/** Sends the response in two network chunks. */
const read = async (cut: number) => {
  const model = await client.createFromReadableStream(
    new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(wire.slice(0, cut)));
        controller.enqueue(new Uint8Array(wire.slice(cut)));
        controller.close();
      },
    }),
    {serverConsumerManifest: noModules},
  );
  for await (const part of model.bytes) void part;
  // A detached array has no length, and `join` would throw.
  return model.array.length === 0 ? '' : model.array.join();
};

const results = [];
for (let cut = 1; cut < wire.length; cut++) results.push(await read(cut));
const bad = results.filter(result => result !== '1,2,3,4,5');
console.log(`${bad.length} of ${results.length} ways to cut the response give: [${bad[0] ?? ''}]`);
process.exit(bad.length > 0 ? 1 : 0);
