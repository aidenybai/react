// @mutant react-reconciler/src/ReactFiberSuspenseComponent.js :: node.memoizedProps.revealOrder !== 'independent' => true
// @mutant react-reconciler/src/ReactFiberComponentStack.js :: if (fiber.child !== childFiber && childFiber !== null) { => if (childFiber !== null) {
// @mutant react-reconciler/src/ReactFiberHiddenContext.js :: setEntangledRenderLanes(prevEntangledRenderLanesCursor.current); => void 0;
import '../../src/tree.ts';
import {check} from '../../src/World.ts';
import {getStackByFiberInDevAndProd} from '../../.source/tree/packages/react-reconciler/src/ReactFiberComponentStack.js';
import {
  DidCapture,
  NoFlags,
} from '../../.source/tree/packages/react-reconciler/src/ReactFiberFlags.js';
import {
  isCurrentTreeHidden,
  popHiddenContext,
  pushHiddenContext,
  reuseHiddenContextOnStack,
} from '../../.source/tree/packages/react-reconciler/src/ReactFiberHiddenContext.js';
import {findFirstSuspended} from '../../.source/tree/packages/react-reconciler/src/ReactFiberSuspenseComponent.js';
import {getEntangledRenderLanes} from '../../.source/tree/packages/react-reconciler/src/ReactFiberWorkLoop.js';
import {
  ActivityComponent,
  HostComponent,
  LazyComponent,
  OffscreenComponent,
  SuspenseComponent,
  SuspenseListComponent,
} from '../../.source/tree/packages/react-reconciler/src/ReactWorkTags.js';

type Kind = 'host' | 'fallback' | 'content' | 'list' | 'waiting list' | 'waiting independent list';

const makeFiber = (kind: Kind, children: ReadonlyArray<any> = []): any => {
  const fiber: any = {
    kind,
    tag:
      kind === 'host'
        ? HostComponent
        : kind === 'fallback' || kind === 'content'
        ? SuspenseComponent
        : SuspenseListComponent,
    flags: kind.startsWith('waiting') ? DidCapture : NoFlags,
    memoizedState: kind === 'fallback' ? {dehydrated: null} : null,
    memoizedProps: {revealOrder: kind.includes('independent') ? 'independent' : 'forwards'},
    child: children[0] ?? null,
    sibling: null,
    return: null,
  };
  children.forEach((child, index) => {
    child.sibling = children[index + 1] ?? null;
    child.return = fiber;
  });
  return fiber;
};

/**
 * The first boundary of a row that shows its fallback. A boundary that shows its
 * content answers for all in it, and so does a list.
 */
const getExpected = (fiber: any): any => {
  if (fiber.kind === 'fallback' || fiber.kind === 'waiting list') return fiber;
  if (fiber.kind === 'content' || fiber.kind === 'list') return null;
  for (let child = fiber.child; child !== null; child = child.sibling) {
    const found = getExpected(child);
    if (found !== null) return found;
  }
  return null;
};

export const findsWhatSuspends = (row: Kind, first: Kind, inFirst: Kind, second: Kind) => {
  const tree = makeFiber(row, [makeFiber(first, [makeFiber(inFirst)]), makeFiber(second)]);
  // What is next to the row is not a part of it.
  makeFiber('host', [tree, makeFiber('fallback')]);
  check(findFirstSuspended(tree) === getExpected(tree), `${[row, first, inFirst, second]}`);
};

type Frame = 'div' | 'Suspense' | 'Suspense Fallback' | 'SuspenseList' | 'Activity' | 'Lazy';

const tags = {
  div: HostComponent,
  Suspense: SuspenseComponent,
  'Suspense Fallback': SuspenseComponent,
  SuspenseList: SuspenseListComponent,
  Activity: ActivityComponent,
  Lazy: LazyComponent,
};

/** The component stack of an error names each parent, from the inside, once. */
export const namesEachParent = (outer: Frame, middle: Frame, inner: Frame) => {
  let parent: any = null;
  for (const frame of [outer, middle, inner, 'div'] as const) {
    const fiber: any = {tag: tags[frame], type: frame, child: null, return: parent};
    if (parent?.tag === SuspenseComponent) {
      // A boundary has the content first, and the fallback next to it.
      const content: any = {tag: OffscreenComponent, child: null, return: parent, sibling: null};
      parent.child = content;
      if (parent.isFallback) {
        fiber.return = parent;
        content.sibling = fiber;
      } else {
        fiber.return = content;
        content.child = fiber;
      }
    } else if (parent !== null) parent.child = fiber;
    fiber.isFallback = frame === 'Suspense Fallback';
    parent = fiber;
  }
  const lines = getStackByFiberInDevAndProd(parent)
    .trim()
    .split('\n')
    .map((line: string) =>
      line
        .trim()
        .replace(/^at /, '')
        .replace(/ \(.*\)$/, ''),
    );
  check(lines.join() === ['div', inner, middle, outer].join(), `The stack is ${lines}`);
};

/** A hidden tree adds the lanes that it skipped, and a pop takes just these away. */
export const undoesHiddenContext = (
  outer: 0 | 1 | 2 | 6,
  inner: 0 | 1 | 2 | 6,
  isVisible: boolean,
) => {
  const fiber: any = {};
  const before = getEntangledRenderLanes();
  check(!isCurrentTreeHidden(), 'The tree is hidden before');
  pushHiddenContext(fiber, {baseLanes: outer});
  check(getEntangledRenderLanes() === (before | outer), 'The outer lanes are wrong');
  if (isVisible) reuseHiddenContextOnStack(fiber);
  else pushHiddenContext(fiber, {baseLanes: inner});
  const added = isVisible ? 0 : inner;
  check(getEntangledRenderLanes() === (before | outer | added), 'The inner lanes are wrong');
  check(isCurrentTreeHidden(), 'The tree is visible');
  popHiddenContext(fiber);
  check(getEntangledRenderLanes() === (before | outer), 'The inner lanes are left');
  popHiddenContext(fiber);
  check(getEntangledRenderLanes() === before && !isCurrentTreeHidden(), 'The outer lanes are left');
};
