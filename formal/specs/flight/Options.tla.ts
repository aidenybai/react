// @mutant react-server/src/ReactFlightHooks.js :: '_' + currentRequest.identifierPrefix + => '_' +
// @mutant react-client/src/ReactFlightClient.js :: this._allowPartialStream = allowPartialStream; => this._allowPartialStream = false;
// @mutant react-client/src/ReactFlightClient.js :: this._nonce = nonce; => this._nonce = undefined;
// @mutant react-server/src/ReactFlightReplyServer.js :: _arraySizeLimit: arraySizeLimit, => _arraySizeLimit: 1e6,
// @mutant react-server/src/ReactFlightServer.js :: pingedTasks.push(task); => ;
import {consumer} from '../../src/flight-platform.ts';
import {OptionCheck, type Option, type OptionEntries} from '../../src/flight-options.ts';
import '../../host/edge.js';
import * as BrowserClient from '../../.source/flight-client-browser/packages/react-server-dom-webpack/src/client/ReactFlightDOMClientBrowser.js';
import * as BrowserReact from '../../.source/flight-server-browser/packages/react/src/ReactServer.js';
import * as BrowserServer from '../../.source/flight-server-browser/packages/react-server-dom-webpack/src/server/ReactFlightDOMServerBrowser.js';
import * as EdgeClient from '../../.source/flight-client-edge/packages/react-server-dom-webpack/src/client/ReactFlightDOMClientEdge.js';
import EdgeDOM from '../../.source/flight-client-edge/packages/react-dom/src/ReactDOMSharedInternals.js';
import * as EdgeReact from '../../.source/flight-server-edge/packages/react/src/ReactServer.js';
import * as EdgeServer from '../../.source/flight-server-edge/packages/react-server-dom-webpack/src/server/ReactFlightDOMServerEdge.js';
import * as NodeClient from '../../.source/flight-client/packages/react-server-dom-webpack/src/client/ReactFlightDOMClientNode.js';
import NodeDOM from '../../.source/flight-client/packages/react-dom/src/ReactDOMSharedInternals.js';
import * as NodeReact from '../../.source/flight-server-node/packages/react/src/ReactServer.js';
import * as NodeServer from '../../.source/flight-server-node/packages/react-server-dom-webpack/src/server/ReactFlightDOMServerNode.js';

/**
 * What the options of the entries do, on each platform: the prefix of the ids,
 * the digest of the error handler, the values that only the client has, the limit
 * of the arrays of a reply, a stream that is allowed to end early, the nonce of
 * the scripts, and the app's own encoding of a form action.
 */
type Host = 'node' | 'edge' | 'browser';
let host!: Host;
let option!: Option;
let isPrerender!: boolean;

const hosts: Record<Host, Pick<OptionEntries, 'Client' | 'Server' | 'React' | 'DOM'>> = {
  node: {Client: NodeClient, Server: NodeServer, React: NodeReact, DOM: NodeDOM},
  edge: {Client: EdgeClient, Server: EdgeServer, React: EdgeReact, DOM: EdgeDOM},
  browser: {Client: BrowserClient, Server: BrowserServer, React: BrowserReact},
};
const {Client, Server} = hosts[host];
const manifest = {
  'app/client.js': {id: 'client', chunks: ['7', 'seven.js'], name: '*'},
};
const check = new OptionCheck(
  {
    ...hosts[host],
    send: (model, server, client) => {
      const read = (stream: unknown) =>
        Client.createFromReadableStream(stream, {serverConsumerManifest: consumer, ...client});
      return isPrerender
        ? Server.prerender(model, manifest, server).then(({prelude}: any) => read(prelude))
        : read(Server.renderToReadableStream(model, manifest, server));
    },
    reply: [{}],
    button: Server.registerClientReference(() => {}, 'app/client.js', 'Button'),
    file: '/static/seven.js',
    isPrerender,
  },
  option,
);

/** @fair */
export const run = () => check.run();
/** @fair */
export const load = () => check.load();

export const neverGivesSomethingElse = () => check.neverGivesSomethingElse();
/** @eventuallyAlways */
export const givesWhatTheOptionSays = () => check.isRight();
