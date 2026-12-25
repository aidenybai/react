// @mutant react-reconciler/src/ReactFiberErrorLogger.js :: const onCaughtError = root.onCaughtError; => const onCaughtError = root.onUncaughtError;
// @mutant react-reconciler/src/ReactCapturedValue.js :: const existing = CapturedStacks.get(value); => const existing = undefined;
import {logged} from '../../src/treeConsole.ts';
import {createRoot, flushSync, React, world} from '../../src/tree.ts';
import {check} from '../../src/World.ts';
import * as Reconciler from '../../.source/tree/packages/react-reconciler/src/ReactFiberReconciler.js';

/**
 * What an app hears of an error: from the component that threw first, through
 * the boundaries that throw it again, to the callback of the root. An error in
 * the callback is not lost either.
 */
type Kind = 'error' | 'string' | 'null';
type Callback = 'default' | 'given' | 'throws';

const {createElement} = React;
let isDone = false;

const Thrower = ({value}: {value: unknown}) => {
  throw value;
};
class Again extends React.Component {
  declare props: {children: unknown};
  state = {error: null as {value: unknown} | null};
  static getDerivedStateFromError(value: unknown) {
    return {error: {value}};
  }
  render() {
    if (this.state.error !== null) throw this.state.error.value;
    return this.props.children;
  }
}
class Boundary extends Again {
  render() {
    return this.state.error === null ? this.props.children : createElement('fallback', null);
  }
}

export const report = (
  kind: Kind,
  callback: Callback,
  isCaught: boolean,
  isThrownAgain: boolean,
) => {
  if (isDone) return;
  isDone = true;
  const value = kind === 'error' ? new Error('The error') : kind === 'string' ? 'The error' : null;
  const fromCallback = new Error('The callback throws');
  const heard: Array<{error: unknown; info: any; isCaught: boolean}> = [];
  const listen = (isCaughtOne: boolean) => (error: unknown, info: any) => {
    heard.push({error, info, isCaught: isCaughtOne});
    if (callback === 'throws') throw fromCallback;
  };
  const container = createRoot().container;
  const root = Reconciler.createContainer(
    container,
    1,
    null,
    false,
    null,
    '',
    callback === 'default' ? Reconciler.defaultOnUncaughtError : listen(false),
    callback === 'default' ? Reconciler.defaultOnCaughtError : listen(true),
    () => {},
    () => {},
    null,
  );
  const thrower = createElement('p', null, createElement(Thrower, {value}));
  const inner = isThrownAgain ? createElement(Again as any, null, thrower) : thrower;
  const app = isCaught ? createElement(Boundary as any, null, inner) : inner;
  flushSync(() => Reconciler.updateContainer(app, root, null, null));
  world.settle();
  check(container.children.length === (isCaught ? 1 : 0), 'The page is wrong');

  if (callback === 'default') {
    const errors = logged.map(([error]) => error);
    const [there, notThere] = isCaught ? [errors, world.errors] : [world.errors, errors];
    check(there.length === 1 && there[0] === value, 'The browser does not hear of the error');
    check(notThere.length === 0, 'The browser hears of the error twice');
    return;
  }
  check(heard.length === 1 && heard[0].error === value, `The app hears ${heard.length} errors`);
  check(heard[0].isCaught === isCaught, 'The wrong callback is called');
  const boundary = heard[0].info.errorBoundary;
  check(isCaught ? boundary instanceof Boundary : boundary === undefined, 'The boundary is wrong');
  // An object keeps the stack of the component that threw it first.
  const isFirst = heard[0].info.componentStack.trim().startsWith('at Thrower');
  check(isFirst === (kind === 'error' || !isThrownAgain), 'The component stack is wrong');
  let thrown: unknown = null;
  try {
    while (world.runTimer());
  } catch (error) {
    thrown = error;
  }
  check(
    thrown === (callback === 'throws' ? fromCallback : null),
    'The error of the callback is lost',
  );
};
