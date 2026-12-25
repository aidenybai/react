// @mutant react-reconciler/src/ReactFiberWorkLoop.js :: if (nestedUpdateCount > NESTED_UPDATE_LIMIT) { => if (nestedUpdateCount > NESTED_UPDATE_LIMIT - 1) {
/**
 * "Maximum update depth exceeded. This can happen when a component repeatedly
 * calls setState inside componentWillUpdate or componentDidUpdate. React limits
 * the number of nested updates to prevent infinite loops."
 */
import {createRoot, dispatch, flushSync, React, show, world} from '../../src/reconciler.ts';

/** `NESTED_UPDATE_LIMIT` of `ReactFiberWorkLoop.js`. The first two updates of a chain don't count. */
const limit = 50;
const events = 2;
let count = 0;

const makeApp = () => {
  const root = createRoot();
  const app = {root, target: 0, hasFailed: false, go: (_target: number) => {}};
  const Counter = () => {
    const [{value, target}, setState] = React.useState({value: 0, target: 0});
    app.go = next => setState({value: 0, target: next});
    React.useLayoutEffect(() => {
      if (value < target) setState({value: value + 1, target});
    });
    return React.createElement('p', {value});
  };
  flushSync(() => root.render(React.createElement(Counter, null)));
  return app;
};
const apps = {a: makeApp(), b: makeApp()};
type Name = keyof typeof apps;
type Length = 'longest' | 'endless';
const lengths = {longest: limit + 2, endless: Infinity};

/**
 * The effect updates the state again after each commit, `length` times. The updates of `a` start
 * from clicks and those of `b` from other events.
 */
export const update = (name: Name, length: Length) => {
  if (count === events || apps[name].hasFailed) return;
  count++;
  const app = apps[name];
  app.target = lengths[length];
  if (length === 'endless') app.hasFailed = true;
  dispatch(name === 'a' ? 'discrete' : 'default', () => app.go(app.target));
};

/** @fair */
export const run = () => {
  world.runTask();
};

const all = [apps.a, apps.b];

/** An endless chain ends with the error, which removes that root only. */
export const stopsEndlessChains = () =>
  !world.idle ||
  all.every(
    ({root, hasFailed}) =>
      !hasFailed ||
      (root.container.children.length === 0 &&
        root.errors.length === 1 &&
        /Maximum update depth exceeded|Minified React error #185/.test(
          String(root.errors[0].error),
        )),
  );

/** Other chains end on their own: each event and each root starts to count at zero. */
export const runsOtherChains = () =>
  !world.idle ||
  all.every(
    ({root, target, hasFailed}) =>
      hasFailed || (show(root.container) === `<p ${target}></p>` && root.errors.length === 0),
  );

/** @alwaysEventually */
export const finishes = () => world.idle;
