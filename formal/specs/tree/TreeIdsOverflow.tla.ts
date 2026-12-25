// @mutant react-reconciler/src/ReactFiberTreeContext.js :: .padStart(numberOfOverflowBits / 5, '0'); => ;
// @mutant react-reconciler/src/ReactFiberTreeContext.js :: forkStack[forkStackIndex++] = treeForkCount; => forkStack[forkStackIndex++] = 0;
import {
  getForksAtLevel,
  getTreeId,
  popTreeContext,
  pushTreeFork,
  pushTreeId,
} from '../../.source/tree/packages/react-reconciler/src/ReactFiberTreeContext.js';
import {check} from '../../src/World.ts';

type Step = '3/3' | '1/1000' | '31/31' | '32/32' | '500/1000';

/** The number of the position without a limit on its bits, in the digits of base 32. */
const getExpected = (steps: ReadonlyArray<{slot: number; forks: number}>): string => {
  const bits = steps.reduce(
    (rest, {slot, forks}) => slot.toString(2).padStart(forks.toString(2).length, '0') + rest,
    '',
  );
  const padded = bits.padStart(Math.ceil(bits.length / 5) * 5, '0');
  const digits = [...padded.matchAll(/.{5}/g)].map(([group]) => parseInt(group, 2).toString(32));
  return digits.join('').replace(/^0+/, '');
};

/**
 * Nine steps take up to 90 bits, so the id overflows its 32 bit integer more
 * than once. It is still the number of the position, and each step is undone.
 */
export const isTheNumberOfThePosition = (a: Step, b: Step) => {
  const steps = [a, b, b, a, a, b, a, b, b].map(step => {
    const [slot, forks] = step.split('/').map(Number);
    return {slot, forks, fiber: {} as any};
  });
  const ids: Array<string> = [];
  steps.forEach(({slot, forks, fiber}, depth) => {
    ids.push(getTreeId());
    pushTreeFork(fiber, forks);
    pushTreeId(fiber, forks, slot - 1);
    check(
      getTreeId() === getExpected(steps.slice(0, depth + 1)),
      `${steps.slice(0, depth + 1).map(step => `${step.slot}/${step.forks}`)} is ${getTreeId()}`,
    );
  });
  for (const {fiber, forks} of steps.reverse()) {
    check(getForksAtLevel(fiber) === forks, 'The number of forks is wrong');
    popTreeContext(fiber);
    check(getTreeId() === ids.pop(), 'A step is not undone');
  }
};
