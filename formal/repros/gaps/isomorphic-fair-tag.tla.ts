/**
 * "Temporal property isEmpty was violated", by a stop after `add`, although
 * `take` is fair. It passes with one more line, `let unused = 0;`: when all the
 * state is in an object of a class, the check loses the fairness.
 *
 * Workaround: a variable that nothing uses.
 */
class Queue {
  items: Array<{done: boolean}> = [];

  get isDone(): boolean {
    return this.items.every(item => item.done);
  }
}
const queue = new Queue();

export const add = () => {
  if (queue.items.length < 1) queue.items.push({done: false});
};

/** @fair */
export const take = () => {
  for (const item of queue.items) item.done = true;
};

/** @alwaysEventually */
export const isEmpty = () => queue.isDone;
