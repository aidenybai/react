/**
 * In development, a client that reads a response in the process that renders it, with
 * `replayConsoleLogs`, replays a log of a component while the render is still running. The server
 * takes the replay for a log of its own component, and sends it again: one `console.log` is two in
 * the response. For a tee, `patchConsole` leaves these out: "The tee's reader is replaying the log
 * that's being emitted".
 *
 * Undecided: the option is off by default for the clients of a server, and nothing says whether it
 * may be used in the process of the render. `patchConsole` only mentions logs from another one.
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
  const Page = async () => {
    console.log('once');
    await new Promise(resolve => setTimeout(resolve, 100));
    return 'page';
  };
  let wire = '';
  const stream = new PassThrough();
  stream.on('data', part => {
    wire += part;
  });
  const root = createFromNodeStream(
    stream,
    {moduleMap: {}, serverModuleMap: null, moduleLoading: null},
    {replayConsoleLogs: true},
  );
  renderToPipeableStream(createElement(Page, null), {}).pipe(stream);
  await root;
  process.stderr.write(String([...wire.matchAll(/^:W/gm)].length));
  process.exit();
}

// The console of the server writes to stdout.
const {stderr} = spawnSync(
  process.execPath,
  ['--conditions=react-server', fileURLToPath(import.meta.url), 'server'],
  {encoding: 'utf8', env: {...process.env, NODE_ENV: 'development'}},
);
console.log('The component logs once. Logs in the response:', stderr);
process.exit(stderr === '1' ? 0 : 1);
