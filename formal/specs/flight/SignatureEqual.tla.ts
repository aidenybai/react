// @mutant react-client/src/ReactFlightReplyClient.js :: if (referenceClosure.id !== referenceId) { => if (false) {
// @mutant react-client/src/ReactFlightReplyClient.js :: return boundArgs.length === numberOfBoundArgs; => return true;
// @mutant react-client/src/ReactFlightReplyClient.js :: throw boundPromise.reason; => return false;
import {
  consumer,
  failScript,
  loadScript,
  manifest,
  run as runWorld,
  webpack,
} from '../../src/flight-platform.ts';
import * as Client from '../../.source/flight-client/packages/react-server-dom-webpack/src/client/ReactFlightDOMClientNode.js';
import * as Server from '../../.source/flight-server-node/packages/react-server-dom-webpack/src/server/ReactFlightDOMServerNode.js';

/**
 * `$$IS_SIGNATURE_EQUAL` of an action, which the server renderer asks to find the
 * `useActionState` that a form was posted from. It says whether the action has that
 * id and that number of bound arguments. While the arguments are still to come it
 * suspends, with a promise that wakes the renderer when there is an answer. When they
 * fail, it throws their reason.
 */
type Origin = 'client' | 'server';
/** Where the action is from: the client's module, or a response, that has its bound arguments. */
let origin!: Origin;
/** How many arguments the server has bound, or the client from a module. */
let first!: 0 | 1 | 2;
/** How many the client binds then. */
let second!: 0 | 1;

const {createFromReadableStream, createServerReference} = Client as any;
const {registerClientReference, registerServerReference, renderToReadableStream} = Server as any;

/** The first argument is a client module. The arguments are there when its chunk is. */
const button = registerClientReference(() => {}, 'button', 'Button');
const values = Array.from({length: first}, (_, index) => (index === 0 ? button : index));

let action: any = null;
const bindMore = (save: any): void => {
  action = second === 0 ? save : save.bind(null, 'more');
};
if (origin === 'client') {
  const save = createServerReference('actions#save', () => {});
  bindMore(first === 0 ? save : save.bind(null, ...values));
} else {
  const save = registerServerReference(() => {}, 'actions', 'save');
  const model = {save: first === 0 ? save : save.bind(null, ...values)};
  const root = createFromReadableStream(renderToReadableStream(model, manifest), {
    serverConsumerManifest: consumer,
  });
  root.then(({save}: any) => bindMore(save));
}

/** The answers for 0 to 3 arguments. */
let answers: null | Array<boolean> = null;
let isOtherEqual = false;
let error: any = null;
let isWaiting = false;
const isAnswered = (): boolean => answers !== null || error !== null;

let hasFailed = false;
/** @fair */
export const loads = () => loadScript();
/** An action that the client binds again is checked with a module that loads. */
export const fails = () => {
  if (webpack.failing.length === 0 || second > 0) return;
  hasFailed = true;
  failScript();
};
/** @fair */
export const run = () => runWorld();
/** The renderer asks, and again when it is woken. @fair */
export const ask = () => {
  if (action === null || isAnswered() || isWaiting) return;
  // Another id doesn't need the arguments.
  isOtherEqual ||= action.$$IS_SIGNATURE_EQUAL('actions#other', first + second);
  try {
    answers = [0, 1, 2, 3].map(count => action.$$IS_SIGNATURE_EQUAL('actions#save', count));
  } catch (thrown: any) {
    if (typeof thrown?.then !== 'function') {
      error = thrown;
      return;
    }
    isWaiting = true;
    const wake = () => void (isWaiting = false);
    thrown.then(wake, wake);
  }
};

/** The arguments of a response wait for the module, and fail with it. */
const mustLoad = origin === 'server' && first > 0;
export const answersRight = () =>
  !isOtherEqual &&
  (answers === null || answers.every((answer, count) => answer === (count === first + second)));
export const throwsTheReason = () =>
  error === null ? !hasFailed || answers === null : hasFailed && error.message === 'offline';
export const waitsOnlyForTheArguments = () => !isWaiting || mustLoad || second > 0;
/** @eventuallyAlways */
export const hasAnAnswer = () => isAnswered();
