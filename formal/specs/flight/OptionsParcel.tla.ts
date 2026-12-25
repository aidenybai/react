// @mutant react-server/src/ReactFlightHooks.js :: '_' + currentRequest.identifierPrefix + => '_' +
// @mutant react-client/src/ReactFlightClient.js :: this._allowPartialStream = allowPartialStream; => this._allowPartialStream = false;
// @mutant react-client/src/ReactFlightClient.js :: this._nonce = nonce; => this._nonce = undefined;
// @mutant react-server/src/ReactFlightReplyServer.js :: _arraySizeLimit: arraySizeLimit, => _arraySizeLimit: 1e6,
// @mutant react-server/src/ReactFlightServer.js :: pingedTasks.push(task); => ;
import {OptionCheck, type Option, type OptionEntries} from '../../src/flight-options.ts';
import '../../host/bundlers.js';
import '../../host/edge.js';
import * as BrowserClient from '../../.source/flight-parcel-client-browser/packages/react-server-dom-parcel/src/client/ReactFlightDOMClientBrowser.js';
import * as BrowserReact from '../../.source/flight-parcel-server-browser/packages/react/src/ReactServer.js';
import * as BrowserServer from '../../.source/flight-parcel-server-browser/packages/react-server-dom-parcel/src/server/ReactFlightDOMServerBrowser.js';
import * as EdgeClient from '../../.source/flight-parcel-client-edge/packages/react-server-dom-parcel/src/client/ReactFlightDOMClientEdge.js';
import EdgeDOM from '../../.source/flight-parcel-client-edge/packages/react-dom/src/ReactDOMSharedInternals.js';
import * as EdgeReact from '../../.source/flight-parcel-server-edge/packages/react/src/ReactServer.js';
import * as EdgeServer from '../../.source/flight-parcel-server-edge/packages/react-server-dom-parcel/src/server/ReactFlightDOMServerEdge.js';
import * as NodeClient from '../../.source/flight-parcel-client-node/packages/react-server-dom-parcel/src/client/ReactFlightDOMClientNode.js';
import NodeDOM from '../../.source/flight-parcel-client-node/packages/react-dom/src/ReactDOMSharedInternals.js';
import * as NodeReact from '../../.source/flight-parcel-server-node/packages/react/src/ReactServer.js';
import * as NodeServer from '../../.source/flight-parcel-server-node/packages/react-server-dom-parcel/src/server/ReactFlightDOMServerNode.js';

/**
 * What `Options.tla.ts` checks, through the entries of `react-server-dom-parcel` for
 * Node, for edge runtimes and for browsers.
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
const check = new OptionCheck(
  {
    ...hosts[host],
    send: (model, server, client) =>
      isPrerender
        ? Server.prerender(model, server).then(({prelude}: any) =>
            Client.createFromReadableStream(prelude, client),
          )
        : Client.createFromReadableStream(Server.renderToReadableStream(model, server), client),
    reply: [],
    button: Server.createClientReference('client', 'Button', ['seven.js']),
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
