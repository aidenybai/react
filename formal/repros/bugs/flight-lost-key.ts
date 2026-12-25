/**
 * The `key` of an element decides which state belongs to it. Two Server Components with keys 'a'
 * and 'b' return the same promise of an array of children. After 'a' is removed, its input must go
 * away, and the input of 'b' must stay. When the promise is also a prop that was sent before, the
 * keys are lost: the input of 'b' goes away, and the one of 'a' stays.
 *
 * `renderFragment` wraps the array in a fragment with the key of the component. When the array was
 * written already, `renderModelDestructive` sends a bare reference to it instead. For elements and
 * promises it doesn't, and says why: "If we're in some kind of context we can't reuse the result of
 * this render or previous renders of this element." Arrays lack the check. An array that a
 * component returns without a promise keeps the key.
 *
 * I found no issue, pull request or test about it in react/react.
 */
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

if (process.argv[2] === 'server') {
  const {createElement} = ((await import('react' as string)) as any).default;
  const {renderToReadableStream} = (await import('react-server-dom-webpack/server.node' as string))
    .default;
  const page = async (isShared: boolean, keys: Array<string>) => {
    const create = async () => [createElement('input', {key: 'input'})];
    const items = create();
    const Items = () => (isShared ? items : create()) as any;
    const list = keys.map(key => createElement(Items, {key}));
    let wire = '';
    const decoder = new TextDecoder();
    const model = {items: isShared ? items : null, list: createElement('section', null, list)};
    for await (const part of renderToReadableStream(model, {})) wire += decoder.decode(part);
    return wire;
  };
  const pages = [];
  for (const isShared of [false, true]) {
    pages.push([await page(isShared, ['a', 'b']), await page(isShared, ['b'])]);
  }
  console.log(JSON.stringify(pages));
  process.exit();
}

process.env.NODE_ENV = 'production';
const {JSDOM} = (await import('jsdom' as string)) as any;
const {window} = new JSDOM('');
Object.assign(globalThis, {window, document: window.document});
Object.assign(globalThis, {__webpack_require__: {u: String}, __webpack_chunk_load__: () => {}});
const {createRoot} = (await import('react-dom/client' as string)) as any;
const {createFromReadableStream} = (
  await import('react-server-dom-webpack/client.browser' as string)
).default;

const [apart, shared]: Array<[string, string]> = JSON.parse(
  execFileSync(
    process.execPath,
    ['--conditions=react-server', fileURLToPath(import.meta.url), 'server'],
    {encoding: 'utf8', env: {...process.env, NODE_ENV: 'production'}},
  ),
);
const show = async ([both, onlyB]: [string, string]): Promise<string> => {
  const container = document.createElement('div');
  const root = createRoot(container);
  const render = async (wire: string) => {
    root.render((await createFromReadableStream(new Response(wire).body, {})).list);
    await new Promise(resolve => setTimeout(resolve, 50));
    return Array.from(container.querySelectorAll('input'));
  };
  const inputs = await render(both);
  inputs[0].value = 'typed in a';
  inputs[1].value = 'typed in b';
  return (await render(onlyB)).map(input => input.value).join();
};
const good = await show(apart);
const bad = await show(shared);
console.log("After 'a' is removed, with an array of its own:", good);
console.log("After 'a' is removed, with an array sent before:", bad);
process.exit(good === 'typed in b' && bad !== good ? 1 : 0);
