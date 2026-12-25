// @mutant react-reconciler/src/ReactCurrentFiber.js :: setCurrentFiber(previousFiber); => void 0;
import {React} from '../../src/treeDev.ts';
import {check} from '../../src/World.ts';
import * as Current from '../../.source/tree-dev/packages/react-reconciler/src/ReactCurrentFiber.js';

type Name = 'none' | 'outer' | 'inner';

const internals: any = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
const fibers: Record<Name, any> = {
  none: null,
  outer: {_debugTask: null},
  inner: {_debugTask: null},
};

/** The fiber that a warning names is the one whose code runs, also after an error in a nested call. */
export const comesBack = (start: Name, outer: Name, inner: Name, throws: boolean) => {
  const expectCurrent = (name: Name) => {
    check(Current.current === fibers[name], `The fiber is not ${name}`);
    check(
      (internals.getCurrentStack === null) === (name === 'none'),
      'The stack is of another fiber',
    );
    check(!Current.isRendering, 'A nested call counts as a render');
  };
  Current.setCurrentFiber(fibers[start]);
  const run = Current.runWithFiberInDEV as any;
  const result = run(
    fibers[outer],
    (value: number) => {
      expectCurrent(outer);
      Current.setIsRendering(true);
      let hasThrown = false;
      try {
        run(fibers[inner], () => {
          expectCurrent(inner);
          if (throws) throw new Error('The error of the test');
        });
      } catch {
        hasThrown = true;
      }
      check(hasThrown === throws, 'The error is lost');
      expectCurrent(outer);
      return value + 1;
    },
    1,
  );
  check(result === 2, 'The result is lost');
  expectCurrent(start);
  Current.resetCurrentFiber();
  expectCurrent('none');
};
