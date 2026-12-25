// @mutant react-server/src/ReactFlightServer.js :: emitErrorChunk(request, errorId, digest, error, false, null); => ;
// @mutant react-server/src/ReactFlightServer.js :: {signal: request.cacheController.signal}, => {signal: new AbortController().signal},
// @mutant react-client/src/ReactFlightReplyClient.js :: {signal: replyLifetimeController.signal}, => {signal: new AbortController().signal},
import {AbortCheck, type AbortWay} from '../../src/flight-abort.ts';
import {consumer, manifest} from '../../src/flight-platform.ts';
import * as Client from '../../.source/flight-client/packages/react-server-dom-webpack/src/client/ReactFlightDOMClientNode.js';
import * as Server from '../../.source/flight-server-node/packages/react-server-dom-webpack/src/server/ReactFlightDOMServerNode.js';

/**
 * The signal that an app gives to the entries, or the `abort` of a pipe, or the
 * cancelling of a stream, before, during and after the render of a model with a
 * promise. The error handler gets the reason, once, if something was still to
 * come, and not for a prerender, which only leaves it out. The client gets all
 * that was there, and an error for the promise. When a response has been
 * written, the signal keeps no listener.
 */
let way!: AbortWay;
/** It is aborted before the call. */
let isEarly!: boolean;

const check = new AbortCheck(
  {
    Server,
    Client,
    server: [manifest],
    nodeClient: [consumer],
    webClient: [{serverConsumerManifest: consumer}],
    reply: [{}],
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
