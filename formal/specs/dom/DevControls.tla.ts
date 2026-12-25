// In development React tells of the misuse of the value of a control, once, and of nothing else. A
// control has the props `first` and then `second`. The rules are those of react.dev on <input>,
// <select> and <textarea>: a control with a value has a handler or is read-only, it isn't null, it
// has no default next to it, and an input doesn't come to have a value or lose it.
// @mutant react-dom-bindings/src/shared/ReactControlledValuePropTypes.js :: props.checked == null => true
// @mutant react-dom-bindings/src/client/ReactDOMComponent.js :: !wasControlled && => false &&
import {getProblem, law} from '../../src/dom-laws.ts';
import {createRoot, h} from '../../src/dom-dev.ts';

type Kind = 'text' | 'checkbox' | 'textarea' | 'select';
type Props = 'none' | 'handler' | 'bare' | 'readOnly' | 'null' | 'undefined' | 'default' | 'both';

const texts: ReadonlyArray<readonly [string, RegExp]> = [
  [
    'handler',
    /^You provided a `(value|checked)` prop to a form field without an `onChange` handler/,
  ],
  ['null', /^`value` prop on `\w+` should not be null/],
  ['both', /must be either controlled or uncontrolled \(specify either/],
  [
    'switch',
    /^A component is changing (an uncontrolled|a controlled) input to be (controlled|uncontrolled)/,
  ],
];
const getProps = (kind: Kind, props: Props) => {
  const [name, value, other] =
    kind === 'checkbox' ? ['checked', true, 'defaultChecked'] : ['value', 'a', 'defaultValue'];
  const onChange = () => {};
  const all: Record<Props, object> = {
    none: {},
    handler: {[name as string]: value, onChange},
    bare: {[name as string]: value},
    readOnly: {[name as string]: value, readOnly: true},
    null: {[name as string]: null, onChange},
    undefined: {[name as string]: undefined, onChange},
    default: {[other as string]: value},
    both: {[name as string]: value, [other as string]: value, onChange},
  };
  return all[props];
};
const hasValue = (props: Props) => ['handler', 'bare', 'readOnly', 'both'].includes(props);

const getExpected = (kind: Kind, first: Props, second: Props) => {
  const expected: Array<string> = [];
  // React looks for these two when the control mounts.
  if (first === 'bare') expected.push('handler');
  if (first === 'both') expected.push('both');
  if ((first === 'null' || second === 'null') && kind !== 'checkbox') expected.push('null');
  if ((kind === 'text' || kind === 'checkbox') && hasValue(first) !== hasValue(second))
    expected.push('switch');
  return expected.sort().join();
};

export const tellsMisuse = (kind: Kind, first: Props, second: Props) =>
  law(() => {
    const render = (props: Props) => {
      const all = getProps(kind, props);
      if (kind === 'select') return h('select', all, h('option', null, 'a'));
      return kind === 'textarea' ? h('textarea', all) : h('input', {type: kind, ...all});
    };
    const root = createRoot();
    const warnings = [...root.render(render(first)), ...root.render(render(second))];
    const found = warnings
      .map(warning => texts.find(([, text]) => text.test(warning))?.[0] ?? warning)
      .sort()
      .join();
    const expected = getExpected(kind, first, second);
    if (found !== expected)
      throw new Error(`${kind} ${first} to ${second}: ${found}, not ${expected}`);
  });
export const holds = () => getProblem() === '';
