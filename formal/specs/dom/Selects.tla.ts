// A <select> with `value` shows, after every update of its value and its options, what a fresh one
// shows. `value` is the first or the only one, or an array with `multiple`.
// @mutant react-dom-bindings/src/client/ReactDOMSelect.js :: options[i].selected = selected; => void 0;
// @mutant react-dom-bindings/src/client/ReactDOMSelect.js :: updateOptions(node, !!props.multiple, value, false); => void 0;
import {getProblem, law} from '../../src/dom-laws.ts';
import {act, createRoot, h, user, world} from '../../src/dom.ts';
import {check} from '../../src/World.ts';

/** All laws hold for all arguments. */
export const holds = () => getProblem() === '';

/** The options that are chosen, as bits: `a`, `b`, `c`. */
type Chosen = 0 | 1 | 5 | 6;
type Options = 'abc' | 'cba' | 'b';
type Choice = 0 | 1 | 2;

const letters = ['a', 'b', 'c'];
const toValue = (chosen: Chosen, isMultiple: boolean) => {
  const values = letters.filter((_, index) => (chosen >> index) & 1);
  return isMultiple ? values : values[0] ?? 'none';
};
const element = (
  key: string,
  isMultiple: boolean,
  chosen: Chosen,
  options: Options,
  isGrouped: boolean,
) => {
  const children = [...options].map(value => h('option', {key: value, value}, value));
  return h(
    'select',
    {key, multiple: isMultiple, value: toValue(chosen, isMultiple), onChange: () => {}},
    isGrouped ? h('optgroup', null, children) : children,
  );
};
const describe = (root: any): string =>
  [...root.container.firstChild.options]
    .map(option => `${option.value}${option.selected ? '!' : ''}`)
    .join();

export const showsItsValue = (
  wasMultiple: boolean,
  isMultiple: boolean,
  before: Chosen,
  after: Chosen,
  options: Options,
) =>
  law(() => {
    const optionsBefore = options === 'abc' ? 'b' : 'abc';
    const root = createRoot();
    act(() => root.render(element('a', wasMultiple, before, optionsBefore, false)));
    act(() => root.render(element('a', isMultiple, after, options, false)));
    const updated = describe(root);
    act(() => root.render(element('b', isMultiple, after, options, false)));
    check(updated === describe(root), `${updated} is not ${describe(root)}`);
    if (!isMultiple) return;
    const values = toValue(after, true) as ReadonlyArray<string>;
    const expected = [...options]
      .map(value => (values.includes(value) ? `${value}!` : value))
      .join();
    check(updated === expected, `${updated} is not ${expected}`);
  });

/** What the user chooses goes back when the state doesn't take it. */
export const refusesAChoice = (
  isMultiple: boolean,
  isGrouped: boolean,
  chosen: Chosen,
  choice: Choice,
) =>
  law(() => {
    const root = createRoot();
    act(() => root.render(element('a', isMultiple, chosen, 'abc', isGrouped)));
    const before = describe(root);
    world.event(() => user.choose(root.container.firstChild, choice));
    check(describe(root) === before, describe(root));
  });
