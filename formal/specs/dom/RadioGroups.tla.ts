// A group of three radio buttons whose value is state goes from any set of buttons and any value to any
// other, so more than one button comes or goes at once. Then the one with the value is checked and no
// other, also after a click that the state doesn't take, and after one that it does. Runs with one
// button that goes are in Radio.
// @mutant react-dom-bindings/src/client/ReactDOMInput.js :: if (props.type === 'radio' && name != null) => if (false)
import {getProblem, law} from '../../src/dom-laws.ts';
import {act, createRoot, h, world} from '../../src/dom.ts';

const buttons = [1, 2, 3];
const groups = [...Array(8).keys()].map(set => buttons.filter(button => set & (1 << (button - 1))));
const root = createRoot();
let choice = 0;
let isAccepted = false;
const show = (group: ReadonlyArray<number>) =>
  root.render(
    h(
      'form',
      null,
      group.map(button =>
        h('input', {
          type: 'radio',
          key: button,
          name: 'x',
          checked: button === choice,
          onChange: () => {
            if (!isAccepted) return;
            choice = button;
            show(group);
          },
        }),
      ),
    ),
  );
const render = (group: ReadonlyArray<number>) => {
  act(() => show(group));
  world.settle();
};
const check = (group: ReadonlyArray<number>, what: string) => {
  const nodes: Array<any> = root.container.firstChild.childNodes;
  const checked = group.filter((_, index) => nodes[index].checked);
  const expected = group.filter(button => button === choice);
  if (nodes.length !== group.length || checked.join() !== expected.join())
    throw new Error(`${what}: ${checked} of ${group} checked, not ${expected}`);
};
const click = (group: ReadonlyArray<number>, index: number, accept: boolean) => {
  isAccepted = accept;
  world.event(() => root.container.firstChild.childNodes[index].click());
  world.settle();
};

export const checksTheChoice = () =>
  law(() => {
    // With the values that the first group has, or none.
    for (const from of groups)
      for (const to of groups)
        for (const before of [0, ...from]) {
          const after = to[(before + from.length) % (to.length + 1)] ?? 0;
          const what = `${from} (${before}) to ${to} (${after})`;
          choice = before;
          render(from);
          check(from, what);
          choice = after;
          render(to);
          check(to, what);
          if (to.length === 0) continue;
          click(to, before % to.length, false);
          check(to, `${what}, refused`);
          click(to, after % to.length, true);
          check(to, `${what}, taken`);
        }
  });
export const holds = () => getProblem() === '';
