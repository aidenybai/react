// @mutant react-server/src/ReactFlightServer.js :: emitErrorChunk(request, errorId, digest, error, false, null); => ;
// @mutant react-server/src/ReactFlightServer.js :: {signal: request.cacheController.signal}, => {signal: new AbortController().signal},
// @mutant react-client/src/ReactFlightReplyClient.js :: {signal: replyLifetimeController.signal}, => {signal: new AbortController().signal},
import {AbortCheck, type AbortWay} from '../../src/flight-abort.ts';
import '../../host/bundlers.js';
import '../../host/edge.js';
import * as BrowserClient from '../../.source/flight-parcel-client-browser/packages/react-server-dom-parcel/src/client/ReactFlightDOMClientBrowser.js';
import * as BrowserServer from '../../.source/flight-parcel-server-browser/packages/react-server-dom-parcel/src/server/ReactFlightDOMServerBrowser.js';
import * as EdgeClient from '../../.source/flight-parcel-client-edge/packages/react-server-dom-parcel/src/client/ReactFlightDOMClientEdge.js';
import * as EdgeServer from '../../.source/flight-parcel-server-edge/packages/react-server-dom-parcel/src/server/ReactFlightDOMServerEdge.js';
import * as NodeClient from '../../.source/flight-parcel-client-node/packages/react-server-dom-parcel/src/client/ReactFlightDOMClientNode.js';
import * as NodeServer from '../../.source/flight-parcel-server-node/packages/react-server-dom-parcel/src/server/ReactFlightDOMServerNode.js';

/**
 * What `Abort.tla.ts` checks, through the entries of `react-server-dom-parcel` for
 * Node, for edge runtimes and for browsers. Only Node has pipes.
 */
type Host = 'node' | 'edge' | 'browser';
let host!: Host;
let way!: AbortWay;
let isEarly!: boolean;

const hosts: Record<Host, {Client: any; Server: any}> = {
  node: {Client: NodeClient, Server: NodeServer},
  edge: {Client: EdgeClient, Server: EdgeServer},
  browser: {Client: BrowserClient, Server: BrowserServer},
};
const isPipe = way === 'pipe' || way === 'prerenderToNodeStream';
const check = new AbortCheck(hosts[host], isPipe && host !== 'node' ? 'stream' : way, isEarly);

export const settles = (outcome: 'value' | 'error') => check.settles(outcome);
export const aborts = () => check.aborts();
/** @fair */
export const run = () => check.run();

export const reportsTheReasonOnce = () => check.reportsTheReasonOnce();
export const givesWhatWasThere = () => check.givesWhatWasThere();
export const keepsNoListener = () => check.keepsNoListener();
const isDone = () => check.isDone();
/** @leadsTo isDone */
export const hasNothingToWaitFor = () => check.canEnd();
