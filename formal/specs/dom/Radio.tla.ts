// Radio buttons of one group, in runs of any length. The value of each is state, or has a default.
// Whether React does right by a group shows in `checked` after each event.
// @mutant react-dom-bindings/src/client/ReactDOMInput.js :: if (props.type === 'radio' && name != null) => if (false)
// @mutant react-dom-bindings/src/client/ReactDOMInput.js :: updateValueIfChanged(otherNode); => void 0;
import {act, createRoot, forget, h, React, world} from '../../src/dom.ts';

type Button = 1 | 2 | 3;
/** How often `onChange` was called in the last event. */
let told = 0;
let choice: 0 | Button = 1;
let mounted: ReadonlyArray<Button> = [1, 2, 3];
let isAccepted = false;
/** The Scheduler counts its tasks, and each removal is one, so a run has a limit of them. */
const limit = 1;
let removed = 0;
/** The name of the group. */
let name: 'x' | 'y' = 'x';

/** Whether the buttons have `checked`. Without it they have a default, and nothing refuses a click. */
let isControlled = true;

const root = createRoot();
/** Another one renders all buttons, though a memo would keep them. */
let round = {};
const Radio = React.memo(({button, group, round: _, ...checked}: any) =>
  h('input', {
    type: 'radio',
    id: String(button),
    name: group,
    ...checked,
    onChange: () => {
      told++;
      if (isAccepted) choice = button;
      show();
    },
  }),
);
const show = () => {
  root.render(
    h(
      'form',
      {key: String(isControlled)},
      mounted.map(button =>
        h(Radio, {
          key: button,
          button,
          group: name,
          round,
          ...(isControlled ? {checked: button === choice} : {defaultChecked: button === 1}),
        }),
      ),
    ),
  );
};
const update = () => {
  act(show);
  world.settle();
};
update();
const getNodes = (): Array<any> => root.container.firstChild.childNodes;

const getChecked = () =>
  getNodes()
    .filter(node => node.checked)
    .map(node => Number(node.getAttribute('id')));
/** What the page shows after the last action. */
let checked: ReadonlyArray<number> = [];
let problem = '';
/** Ends each action, so that runs of any length have few states: see `forget`. It must change nothing. */
const rest = () => {
  checked = getChecked();
  forget(() => {
    round = {};
    show();
  });
  if (getChecked().join() !== checked.join()) problem = 'another render changes a button';
};
rest();
rest();

export const uncontrol = () => {
  if (!isControlled || choice !== 1 || mounted.length < 3) return;
  told = 0;
  isControlled = false;
  update();
  rest();
};

export const click = (button: Button, accept: boolean) => {
  if (!mounted.includes(button) || !(isControlled || accept)) return;
  told = 0;
  isAccepted = accept;
  world.event(() =>
    getNodes()
      .find(node => node.getAttribute('id') === String(button))
      .click(),
  );
  isAccepted = false;
  rest();
};

export const choose = (button: 0 | Button) => {
  if (!isControlled) return;
  told = 0;
  choice = button;
  update();
  rest();
};

/** The first button goes, or comes back as the last one. */
export const toggle = () => {
  if (!isControlled || (mounted.includes(1) && removed === limit)) return;
  told = 0;
  if (mounted.includes(1)) {
    removed++;
    mounted = mounted.filter(button => button !== 1);
  } else mounted = [...mounted, 1];
  update();
  rest();
};

export const rename = () => {
  told = 0;
  name = name === 'x' ? 'y' : 'x';
  update();
  rest();
};

export const staysAsItIs = () => problem === '';

/** @refines ./Radio.tla */
export const refinesRadio = () => ({
  checked: new Set(checked),
  choice: choice as number,
  mounted: new Set(mounted as ReadonlyArray<number>),
  told,
});

/** The name must be in the DOM too, or the browser has other groups than React. */
export const isNamed = () => getNodes().every(node => node.name === name);
