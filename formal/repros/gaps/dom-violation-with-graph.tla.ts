/**
 * `isSmall` fails after two steps. tla-ts finds that at once, and then writes the state with every path
 * through the array `nodes`, whose nodes link to each other as those of a DOM do. That takes minutes,
 * and in the end it stops for want of memory and never says that the invariant is violated. With
 * `new Nodes()` in place of the array, as an instance of a class, it says so after some seconds.
 */
interface Link {
  readonly links: Array<Link>;
}
const nodes: Array<Link> = [];
let count = 0;

export const add = () => {
  if (nodes.length === 0) {
    for (let index = 0; index < 24; index++) nodes.push({links: []});
    for (const node of nodes) node.links.push(...nodes);
  }
  count++;
};

export const isSmall = () => count < 2;
