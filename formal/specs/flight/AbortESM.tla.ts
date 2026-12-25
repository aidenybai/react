// @mutant react-server/src/ReactFlightServer.js :: emitErrorChunk(request, errorId, digest, error, false, null); => ;
// @mutant react-server/src/ReactFlightServer.js :: {signal: request.cacheController.signal}, => {signal: new AbortController().signal},
// @mutant react-client/src/ReactFlightReplyClient.js :: {signal: replyLifetimeController.signal}, => {signal: new AbortController().signal},
import {AbortCheck, type AbortWay} from '../../src/flight-abort.ts';
import '../../host/bundlers.js';
import * as Browser from '../../.source/flight-esm-client-browser/packages/react-server-dom-esm/src/client/ReactFlightDOMClientBrowser.js';
import * as Client from '../../.source/flight-esm-client-node/packages/react-server-dom-esm/src/client/ReactFlightDOMClientNode.js';
import * as Server from '../../.source/flight-esm-server-node/packages/react-server-dom-esm/src/server/ReactFlightDOMServerNode.js';

/**
 * What `Abort.tla.ts` checks, through the entries of `react-server-dom-esm`: the server
 * and the client for Node, and the client of a browser for a reply.
 */
let way!: 'pipe' | 'prerenderToNodeStream' | 'reply';
let isEarly!: boolean;

const check = new AbortCheck(
  {
    Server,
    Client: way === 'reply' ? Browser : Client,
    server: ['file:///app/'],
    nodeClient: ['/modules/', '/static/'],
    reply: ['file:///app/'],
  },
  way,
  isEarly,
);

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
