// @mutant react-server/src/ReactFlightServer.js :: const binaryLength = byteLengthOfChunk(textChunk); => const binaryLength = textChunk.length;
// @mutant react-server/src/ReactFlightServer.js :: writtenStrings.set(value, ref); => writtenStrings.set(value, serializeByValueID(outlinedId + 1));
// @mutant react-server/src/ReactFlightServer.js :: pingedTasks.push(task); => ;
import {bundler, createResponse, failChunk, loadChunk} from '../../src/flight-client.ts';
import {isSame, Reader} from '../../src/flight-reader.ts';
import {React, References, render, world} from '../../src/flight-server.ts';

/**
 * Values that get rows of their own: a client module, the long names of its
 * chunks, a long text, elements that are too many for one row, and a blob. The
 * client reads what the server was given, wherever the bytes are cut in two, and
 * whenever the chunks of the modules are there.
 */
const {createElement} = React as any;
const chunk = 'a-long-name-of-a-chunk';
const manifest = {
  // Two modules share a chunk, whose long name is sent once.
  'button#Button': {id: 'button', chunks: [chunk, `${chunk}.js`], name: 'Button'},
  'link#Link': {id: 'link', chunks: [chunk, `${chunk}.js`], name: 'Link'},
  now: {id: 'now', chunks: [], name: '*'},
};
bundler.modules = {
  button: {Button: 'the button'},
  link: {Link: 'the link'},
  now: {default: 'is there', __esModule: true},
};
const reference = (id: string, name: string) =>
  (References.registerClientReference as any)(() => {}, id, name);
const Button = reference('button', 'Button');
const Link = reference('link', 'Link');
const Now = reference('now', '');

const element = (type: unknown, props: object, key: string | null = null) => ({
  $$typeof: Symbol.for('react.transitional.element'),
  type,
  key,
  ref: null,
  props,
});
const line = 'é€𝄞 and some more text ';
/** Together longer than the largest row. */
const paragraphs = Array.from({length: 5}, (_, index) => `${index} ${'text '.repeat(200)}`);

const models = {
  modules: {
    model: () => ({
      both: [Button, Link, Button],
      now: Now,
      element: createElement(Link, {to: '/'}),
    }),
    expected: {
      both: ['the button', 'the link', 'the button'],
      now: 'is there',
      element: element('the link', {to: '/'}),
    },
  },
  text: {
    model: () => ({a: line.repeat(50), b: '$', c: line.repeat(50)}),
    expected: {a: line.repeat(50), b: '$', c: line.repeat(50)},
  },
  // A text that UTF-8 can't write stays in the model.
  surrogate: {
    model: () => [`\ud800${'x'.repeat(1100)}`],
    expected: [`\ud800${'x'.repeat(1100)}`],
  },
  elements: {
    model: () =>
      createElement(
        'main',
        null,
        paragraphs.map((text, index) => createElement('p', {key: index}, text)),
      ),
    expected: element('main', {
      children: paragraphs.map((text, index) => {
        const paragraph = element('p', {children: text}, String(index));
        // The row is full after four of them.
        return index < 4 ? paragraph : {state: 'value', items: [], value: paragraph};
      }),
    }),
  },
  blob: {
    model: () => ({file: new Blob(['é\n1:'], {type: 'text/plain'}), after: 1}),
    expected: {
      file: {
        type: 'text/plain',
        bytes: {state: 'value', items: [], value: new TextEncoder().encode('é\n1:').buffer},
      },
      after: 1,
    },
  },
};

let name!: keyof typeof models;
const destination = render(models[name].model(), {manifest});
/** The server reads a blob later. The bytes are there when its response ends. */
let bytes: Uint8Array = new Uint8Array(0);
/** @fair */
export const renders = () => {
  if (bytes.length > 0) return;
  world.settle();
  if (destination.isEnded) bytes = destination.bytes;
};
/** The places to cut are at each byte, or at some of a long response. */
const step = name === 'modules' || name === 'blob' ? 1 : 97;
let cut = 0;
let phase: 'start' | 'first' | 'all' = 'start';
let isLoaded = name !== 'modules';
let hasFailed = false;
const reader = new Reader();
let seen: any = undefined;
let response = createResponse();

/** @fair */
export const receives = () => {
  if (bytes.length === 0) return;
  if (phase === 'start') {
    seen = reader.read(response.row(0));
    response.writeBytes(bytes.slice(0, cut));
    phase = 'first';
  } else if (phase === 'first') {
    response.writeBytes(bytes.slice(cut));
    response.close();
    phase = 'all';
  }
};
/** @fair */
export const loads = () => {
  if (isLoaded || bundler.chunks[chunk] === undefined) return;
  isLoaded = true;
  world.event(() => loadChunk(chunk));
};
export const failsToLoad = () => {
  if (isLoaded || bundler.chunks[chunk] === undefined) return;
  isLoaded = true;
  hasFailed = true;
  world.event(() => failChunk(chunk, new Error('offline')));
};
export const cutsLater = () => {
  if (phase === 'start' && cut + step < bytes.length) cut += step;
};

const isComplete = () => phase === 'all' && isLoaded && reader.waiting === 0;
export const arrivesUnchanged = () =>
  !isComplete() ||
  hasFailed ||
  isSame(seen, {state: 'value', items: [], value: models[name].expected});
export const failsWithItsModule = () => !isComplete() || !hasFailed || seen.state === 'error';
/** @eventuallyAlways */
export const arrives = () => isComplete();
