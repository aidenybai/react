// @mutant react-reconciler/src/ReactFiberMutationTracking.js :: viewTransitionMutationContext = prev; => void 0;
// @mutant react-reconciler/src/getComponentNameFromFiber.js :: return getContextName(consumer._context) + '.Consumer'; => return getContextName(consumer._context);
// @mutant react-reconciler/src/ReactFiberFlags.js :: export const MountPassiveDev = /*              */ 0b0100000000000000000000000000000; => export const MountPassiveDev = 0b0010000000000000000000000000000;
import {React} from '../../src/commit-stable.ts';
import {check} from '../../src/World.ts';
import * as Fibers from '../../.source/commit/packages/react-reconciler/src/ReactFiber.js';
import * as Flags from '../../.source/commit/packages/react-reconciler/src/ReactFiberFlags.js';
import * as Mutations from '../../.source/commit/packages/react-reconciler/src/ReactFiberMutationTracking.js';
import {clz32} from '../../.source/commit/packages/react-reconciler/src/clz32.js';
import * as Names from '../../.source/commit/packages/react-reconciler/src/getComponentNameFromFiber.js';
import getComponentNameFromType from '../../.source/commit/packages/shared/getComponentNameFromType.js';

/** The pure helpers of the commit phase. */

type Bit = 0 | 1 | 2 | 3 | 7 | 8 | 15 | 16 | 23 | 24 | 29 | 30 | 31;

/** The highest bit alone decides, and zero has 32 leading zeros. */
export const countsLeadingZeros = (highest: Bit, others: 'none' | 'all' | 'lowest') => {
  const rest = others === 'none' ? 0 : others === 'all' ? 2 ** highest - 1 : highest > 0 ? 1 : 0;
  check(clz32(2 ** highest + rest) === 31 - highest, `clz32 of bit ${highest}`);
  check(clz32(0) === 32, 'clz32 of 0');
};

/** Names for a flag that is in use for another one, on fibers of another kind. */
const aliases = [
  'Hydrate',
  'ScheduleRetry',
  'ShouldSuspendCommit',
  'ViewTransitionNamedMount',
  'DidDefer',
  'FormReset',
  'AffectedParentLayout',
  'RefStatic',
];

/** Each flag has its own bit, and only the static ones survive a render. */
export const separatesTheFlags = () => {
  const flags: Record<string, number> = {...(Flags as any)};
  const names = Object.keys(flags).filter(
    name =>
      !name.endsWith('Mask') &&
      name !== 'NoFlags' &&
      name !== 'ViewTransitionNamedStatic' &&
      !aliases.includes(name),
  );
  const isOneBit = names.every(
    name => flags[name] > 0 && 31 - clz32(flags[name]) === Math.log2(flags[name]),
  );
  const isApart = new Set(names.map(name => flags[name])).size === names.length;
  const isStatic = names.every(
    name =>
      ((flags.StaticMask & flags[name]) !== 0) ===
      (name.includes('Static') || name === 'MaySuspendCommit' || name === 'Forked'),
  );
  const isMasked =
    (flags.HostEffectMask & flags.StaticMask) === 0 &&
    [flags.MutationMask, flags.LayoutMask, flags.PassiveMask].every(
      mask => (mask & ~flags.HostEffectMask) === 0,
    );
  return isOneBit && isApart && isStatic && isMasked;
};

type Step = 'mutate' | 'nothing';

/**
 * A nested boundary has its own answer to whether something changed, and the one around it keeps
 * its own. The answer of the root is for a flag that no build has on.
 */
export const nestsMutations = (outer: Step, inner: Step, after: Step) => {
  const run = (step: Step) => {
    if (step === 'mutate') Mutations.trackHostMutation();
  };
  Mutations.pushRootMutationContext();
  const first = Mutations.pushMutationContext();
  run(outer);
  const second = Mutations.pushMutationContext();
  check(!Mutations.viewTransitionMutationContext, 'A nested boundary starts without a mutation');
  run(inner);
  check(Mutations.viewTransitionMutationContext === (inner === 'mutate'), 'The inner answer');
  Mutations.popMutationContext(second);
  check(Mutations.viewTransitionMutationContext === (outer === 'mutate'), 'The outer answer');
  run(after);
  Mutations.popMutationContext(first);
  check(!Mutations.viewTransitionMutationContext, 'The context of the root is as before');
};

type Kind =
  | 'host'
  | 'function'
  | 'anonymous'
  | 'displayName'
  | 'class'
  | 'forwardRef'
  | 'namedForwardRef'
  | 'provider'
  | 'consumer'
  | 'namedContext'
  | 'fragment'
  | 'strict'
  | 'profiler'
  | 'suspense'
  | 'activity'
  | 'viewTransition';

function Named() {
  return null;
}
class Classic extends React.Component {}
const context = React.createContext(null);
const namedContext = Object.assign(React.createContext(null), {displayName: 'Theme'});
const types: Record<Kind, [any, string | null]> = {
  host: ['p', 'p'],
  function: [Named, 'Named'],
  anonymous: [
    (
      () => () =>
        null
    )(),
    null,
  ],
  displayName: [Object.assign(() => null, {displayName: 'Shown'}), 'Shown'],
  class: [Classic, 'Classic'],
  forwardRef: [React.forwardRef(Named), 'ForwardRef(Named)'],
  namedForwardRef: [Object.assign(React.forwardRef(Named), {displayName: 'Input'}), 'Input'],
  provider: [context, 'Context'],
  consumer: [context.Consumer, 'Context.Consumer'],
  namedContext: [namedContext.Consumer, 'Theme.Consumer'],
  fragment: [React.Fragment, 'Fragment'],
  strict: [React.StrictMode, 'StrictMode'],
  profiler: [React.Profiler, 'Profiler'],
  suspense: [React.Suspense, 'Suspense'],
  activity: [React.Activity, 'Activity'],
  viewTransition: [React.ViewTransition, 'ViewTransition'],
};

/**
 * A fiber has the name that the type of its element has. The one of `memo` has none, since its name
 * comes from the function in it, which has a fiber of its own.
 */
export const namesComponents = (kind: Kind) => {
  const [type, name] = types[kind];
  const fiber = Fibers.createFiberFromElement(React.createElement(type), 0, 0);
  check(Names.default(fiber) === name, `The fiber of ${kind} is ${Names.default(fiber)}`);
  check(Names.getComponentNameFromOwner(fiber) === name, `The owner ${kind}`);
  // A function without a name is the only one that the type calls null too.
  check(getComponentNameFromType(type) === name || kind === 'host', `The type of ${kind}`);
};

export const namesServerComponents = () =>
  Names.getComponentNameFromOwner({name: 'Page'} as any) === 'Page' &&
  Names.getComponentNameFromOwner({} as any) === null;
