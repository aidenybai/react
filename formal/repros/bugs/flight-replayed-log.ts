/**
 * In development, a server that reads another server's response replays its logs with a badge, and
 * sends them on to its own client. `unbadgeConsole` takes the badge off again: "This mutates the
 * args to remove any badges that was added by a FlightClient". So the log must arrive as it was
 * written. A log whose first argument isn't a string gets one more: `console.log({a: 1})` arrives
 * as `console.log('', {a: 1})`.
 *
 * `bindToConsole` puts the badge before such an argument, with a format of its own. `unbadgeConsole`
 * replaces the badge with the rest of the format, which is empty, instead of removing it.
 *
 * I found no issue, pull request or test about it in react/react.
 */
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

if (process.argv[2] === 'server') {
  const {createElement} = ((await import('react' as string)) as any).default;
  const {renderToPipeableStream} = (await import('react-server-dom-webpack/server.node' as string))
    .default;
  const {createFromNodeStream} = (await import('react-server-dom-webpack/client.node' as string))
    .default;
  const {PassThrough} = await import('node:stream');
  const manifest = {moduleMap: {}, serverModuleMap: null, moduleLoading: null};
  const render = async (component: () => unknown): Promise<string> => {
    let wire = '';
    const stream = new PassThrough();
    renderToPipeableStream(createElement(component, null), {}).pipe(stream);
    for await (const part of stream) wire += part;
    return wire;
  };
  /** The arguments of each call of the console in a response. */
  const getLogs = (wire: string) =>
    [...wire.matchAll(/^:W(.*)$/gm)].map(([, row]) => JSON.parse(row).slice(4));

  const first = await render(() => {
    console.log('text', 1);
    console.log({a: 1}, 2);
    return 'first';
  });
  const second = await render(async () => {
    const stream = new PassThrough();
    const root = createFromNodeStream(stream, manifest, {replayConsoleLogs: true});
    stream.end(first);
    return await root;
  });
  process.stderr.write(JSON.stringify([getLogs(first), getLogs(second)]));
  process.exit();
}

// The console of the server writes to stdout.
const {stderr} = spawnSync(
  process.execPath,
  ['--conditions=react-server', fileURLToPath(import.meta.url), 'server'],
  {encoding: 'utf8', env: {...process.env, NODE_ENV: 'development'}},
);
const [sent, forwarded]: Array<Array<Array<unknown>>> = JSON.parse(stderr);
console.log('The arguments of two logs:     ', JSON.stringify(sent));
console.log('After a server forwarded them: ', JSON.stringify(forwarded));
const isSame = (index: number) => JSON.stringify(sent[index]) === JSON.stringify(forwarded[index]);
process.exit(isSame(0) && !isSame(1) ? 1 : 0);
