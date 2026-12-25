/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** Compares `host/web.js` with the classes of Node on random programs: `node --test src/web.test.ts`. */
import assert from 'node:assert/strict';
import {Readable as NodeReadable} from 'node:stream';
import test from 'node:test';

const native = {
  TextDecoder: globalThis.TextDecoder,
  ReadableStream: globalThis.ReadableStream,
  FormData: globalThis.FormData,
  Blob: globalThis.Blob,
  File: globalThis.File,
};
await import('../host/web.js' as string);
const {TextDecoder, ReadableStream, FormData, Blob, File} = globalThis;
const ours: typeof native = {TextDecoder, ReadableStream, FormData, Blob, File};

let seed = 1;
const random = (count: number): number => {
  seed = (seed * 48271) % 2147483647;
  return seed % count;
};
const pick = <T>(items: ReadonlyArray<T>): T => items[random(items.length)];

test('TextDecoder decodes any pieces of valid UTF-8', () => {
  const characters = ['a', '\n', 'é', '€', '😀', '\ufeff', '\u0000'];
  for (let round = 0; round < 3000; round++) {
    const text = Array.from({length: random(6)}, () => pick(characters)).join('');
    const ignoreBOM = random(2) === 0;
    // Without `ignoreBOM`, Node also drops marks that aren't at the start. Flight sets it.
    if (!ignoreBOM && text.lastIndexOf('\ufeff') > 0) continue;
    const bytes = new TextEncoder().encode(text);
    const cuts = [random(bytes.length + 1), random(bytes.length + 1)].sort((a, b) => a - b);
    const pieces = [bytes.slice(0, cuts[0]), bytes.slice(cuts[0], cuts[1]), bytes.slice(cuts[1])];
    const run = (Decoder: typeof TextDecoder) => {
      const decoder = new Decoder('utf-8', {ignoreBOM});
      return [...pieces.map(piece => decoder.decode(piece, {stream: true})), decoder.decode()];
    };
    assert.deepEqual(run(ours.TextDecoder), run(native.TextDecoder));
  }
});

type Step = 'enqueue' | 'close' | 'error' | 'read' | 'cancel';

const runStream = async (
  Stream: typeof ReadableStream,
  steps: ReadonlyArray<Step>,
  isBytes: boolean,
) => {
  const log: Array<string> = [];
  let controller: any;
  let count = 0;
  const source: any = {
    start: (value: any) => void (controller = value),
    cancel: (reason: unknown) => void log.push(`cancelled ${reason}`),
  };
  if (isBytes) source.type = 'bytes';
  const reader = new Stream(source).getReader();
  for (const step of steps) {
    const id = ++count;
    try {
      if (step === 'enqueue') controller.enqueue(isBytes ? new Uint8Array([id, id]) : id);
      if (step === 'close') controller.close();
      if (step === 'error') controller.error(`error ${id}`);
      if (step === 'cancel') await reader.cancel(`reason ${id}`);
      if (step === 'read') {
        reader.read().then(
          ({value, done}) => log.push(`${id}: ${value} ${done}`),
          error => log.push(`${id}: failed ${error}`),
        );
      }
    } catch (error) {
      log.push(`${id}: ${step} throws ${error instanceof TypeError ? 'a TypeError' : error}`);
    }
    await new Promise(resolve => setImmediate(resolve));
  }
  return log;
};

test('ReadableStream gives the same answers', async () => {
  const steps: ReadonlyArray<Step> = [
    'enqueue',
    'enqueue',
    'read',
    'read',
    'close',
    'error',
    'cancel',
  ];
  for (let round = 0; round < 1500; round++) {
    const program = Array.from({length: 1 + random(7)}, () => pick(steps));
    const isBytes = random(2) === 0;
    assert.deepEqual(
      await runStream(ours.ReadableStream, program, isBytes),
      await runStream(native.ReadableStream, program, isBytes),
      `${isBytes ? 'bytes' : 'default'}: ${program}`,
    );
  }
});

test('FormData, Blob and File hold the same entries', async () => {
  const run = async (host: typeof native) => {
    // The `FormData` of Node makes a file with the global class.
    Object.assign(globalThis, host);
    const data: any = new host.FormData();
    data.append('a', '1');
    data.append('b', '2');
    data.append('a', '3');
    data.append('file', new host.File(['é', new Uint8Array([1])], 'x.txt', {type: 'text/plain'}));
    data.append('blob', new host.Blob(['ab'], {type: 'image/png'}), 'blob');
    data.set('b', '4');
    data.delete('missing');
    const file: any = data.get('file');
    const bytes = [];
    for (const reader = file.stream().getReader(); ; ) {
      const {value, done} = await reader.read();
      if (done) break;
      bytes.push(...value);
    }
    const blob: any = data.get('blob');
    return {
      entries: [...data.entries()].map(([key, value]) => [key, typeof value]),
      file: [file.name, file.type, file.size, bytes],
      blob: [blob.name, blob.type, blob.size],
      has: [data.has('a'), data.has('missing'), data.get('missing')],
    };
  };
  assert.deepEqual(await run(ours), await run(native));
});

const {Readable} = (await import('../host/stream.js' as string)) as {Readable: typeof NodeReadable};

type Part = 'chunk' | 'wait' | 'end' | 'error' | 'cancel';

/** Reads a source that gives its chunks at once or after a wait. */
const runReadable = async (Source: typeof NodeReadable, parts: ReadonlyArray<Part>) => {
  const log: Array<string> = [];
  const wait = () => new Promise(resolve => setImmediate(resolve));
  let count = 0;
  let left = [...parts];
  let isReading = false;
  const give = async (source: NodeReadable) => {
    if (isReading) return;
    isReading = true;
    for (let part = left.shift(); part !== undefined; part = left.shift()) {
      if (part === 'chunk') source.push(new Uint8Array([count++]));
      if (part === 'wait') await wait();
      if (part === 'end') {
        source.push(null);
        left = [];
      }
      if (part === 'error' || part === 'cancel') {
        // What was pushed before is read first.
        await wait();
        source.destroy(part === 'error' ? new Error('failed') : undefined);
        left = [];
      }
    }
    isReading = false;
  };
  const source: NodeReadable = new Source({
    read() {
      void give(this);
    },
  });
  source.on('data', chunk => log.push(`data ${[...chunk]}`));
  source.on('end', () => log.push('end'));
  source.on('error', error => log.push(`error ${error.message}`));
  source.on('close', () => log.push('close'));
  for (let count = 0; count < 20; count++) await wait();
  return log;
};

test('Readable gives the same events', async () => {
  for (let round = 0; round < 300; round++) {
    const parts: Array<Part> = Array.from({length: random(6)}, () =>
      pick(['chunk', 'chunk', 'wait']),
    );
    parts.push(pick(['end', 'end', 'error', 'cancel']));
    assert.deepEqual(
      await runReadable(Readable, parts),
      await runReadable(NodeReadable, parts),
      parts.join(),
    );
  }
});
