// @mutant react-server/src/ReactFlightHooks.js :: '_' + currentRequest.identifierPrefix + => '_' +
// @mutant react-client/src/ReactFlightClient.js :: this._allowPartialStream = allowPartialStream; => this._allowPartialStream = false;
// @mutant react-client/src/ReactFlightClient.js :: this._nonce = nonce; => this._nonce = undefined;
// @mutant react-server/src/ReactFlightReplyServer.js :: _arraySizeLimit: arraySizeLimit, => _arraySizeLimit: 1e6,
// @mutant react-server/src/ReactFlightServer.js :: pingedTasks.push(task); => ;
import {OptionCheck, type Option} from '../../src/flight-options.ts';
import {Pipe, toWeb} from '../../src/flight-platform.ts';
import '../../host/bundlers.js';
import * as Browser from '../../.source/flight-esm-client-browser/packages/react-server-dom-esm/src/client/ReactFlightDOMClientBrowser.js';
import * as Client from '../../.source/flight-esm-client-node/packages/react-server-dom-esm/src/client/ReactFlightDOMClientNode.js';
import DOM from '../../.source/flight-esm-client-node/packages/react-dom/src/ReactDOMSharedInternals.js';
import * as React from '../../.source/flight-esm-server-node/packages/react/src/ReactServer.js';
import * as Server from '../../.source/flight-esm-server-node/packages/react-server-dom-esm/src/server/ReactFlightDOMServerNode.js';

/**
 * What `Options.tla.ts` checks, through the entries of `react-server-dom-esm`: the server
 * for Node, with its client for Node, or with the one for browsers.
 */
let isBrowser!: boolean;
let option!: Option;
let isPrerender!: boolean;

const {prerenderToNodeStream, registerClientReference, renderToPipeableStream} = Server as any;
/** The client for Node can't send a reply. */
const hasReply = option === 'temporary' || option === 'limit';
const send = (model: unknown, server: any, client: object): PromiseLike<any> => {
  const read = (pipe: (destination: any) => void) => {
    if (isBrowser || hasReply)
      return Browser.createFromReadableStream(
        toWeb(pipe) as any,
        {
          ...client,
          moduleBaseURL: '/static/',
        } as any,
      );
    const stream = new Pipe();
    const root = (Client.createFromNodeStream as any)(stream, '/modules/', '/static/', client);
    pipe(stream);
    return root;
  };
  if (isPrerender)
    return prerenderToNodeStream(model, 'file:///app/', server).then(({prelude}: any) =>
      read(destination => {
        prelude.on('data', (chunk: unknown) => destination.write(chunk));
        prelude.on('end', () => destination.end());
      }),
    );
  const {abort, pipe} = renderToPipeableStream(model, 'file:///app/', server);
  // A pipe has no signal, but a function that aborts it.
  const {signal} = server;
  if (signal !== undefined) setTimeout(() => abort(signal.reason));
  return read(pipe);
};
const check = new OptionCheck(
  {
    Server,
    Client: Browser,
    React,
    DOM: isBrowser ? undefined : DOM,
    send,
    reply: ['file:///app/'],
    button: registerClientReference(() => {}, 'file:///app/client.js', 'Button'),
    file: '/static/client.js',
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
