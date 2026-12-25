// In development React tells of a prop that it can't write as it is, or that has another name, once,
// and of nothing else: https://react.dev/link/attribute-behavior and react.dev on common components.
// @mutant react-dom-bindings/src/shared/warnValidStyle.js :: warnedStyleValues[value] = true; => void 0;
// @mutant react-dom-bindings/src/shared/ReactDOMUnknownPropertyHook.js :: possibleStandardNames.hasOwnProperty(lowerCasedName) => false
import {getProblem, law} from '../../src/dom-laws.ts';
import {createRoot, h} from '../../src/dom-dev.ts';

const call = () => {};
/** Each is a prop and the text that tells of it, or '' when it is fine. */
const cases: ReadonlyArray<readonly [object, string]> = [
  [{title: 'a'}, ''],
  [{title: null}, ''],
  [{title: undefined}, ''],
  [{lang: 1}, ''],
  [{'data-a': true}, ''],
  [{'data-b': 'a'}, ''],
  [{'aria-label': 'a'}, ''],
  [{'aria-hidden': true}, ''],
  [{hidden: true}, ''],
  [{hidden: false}, ''],
  [{contentEditable: false}, ''],
  [{spellCheck: true}, ''],
  [{download: true}, ''],
  [{tabIndex: 0}, ''],
  [{className: 'a'}, ''],
  [{unknown: 'a'}, ''],
  [{onClick: call}, ''],
  [{onClickCapture: call}, ''],
  [{onKeyDown: undefined}, ''],
  [{suppressContentEditableWarning: true}, ''],
  [{style: {color: 'red', WebkitTransform: 'none', '--a-b': 1}}, ''],
  [{style: null}, ''],
  [{class: 'a'}, 'Invalid DOM property `class`. Did you mean `className`?'],
  [{tabindex: 0}, 'Invalid DOM property `tabindex`. Did you mean `tabIndex`?'],
  [{'accept-charset': 'a'}, 'Invalid DOM property `accept-charset`. Did you mean `acceptCharset`?'],
  [{fooBar: 'a'}, 'React does not recognize the `fooBar` prop on a DOM element.'],
  [{role: NaN}, 'Received NaN for the `role` attribute.'],
  [{slot: true}, 'Received `true` for a non-boolean attribute `slot`.'],
  [{nonce: false}, 'Received `false` for a non-boolean attribute `nonce`.'],
  [{color: call}, 'Invalid value for prop `color` on <p> tag.'],
  [{media: Symbol('a')}, 'Invalid value for prop `media` on <p> tag.'],
  [{inert: ''}, 'Received an empty string for a boolean attribute `inert`.'],
  [{itemScope: 'false'}, 'Received the string `false` for the boolean attribute `itemScope`.'],
  [{onclick: call}, 'Invalid event handler property `onclick`. Did you mean `onClick`?'],
  [{onFoo: call}, 'Unknown event handler property `onFoo`. It will be ignored.'],
  [{'on-foo': call}, 'Unknown event handler property `on-foo`. It will be ignored.'],
  [{onFocusIn: call}, 'React uses onFocus and onBlur instead of onFocusIn and onFocusOut.'],
  [{innerHTML: 'a'}, 'Directly setting property `innerHTML` is not permitted.'],
  [{aria: 'a'}, 'The `aria` attribute is reserved for future use in React.'],
  [{'aria-foo': 'a'}, 'Invalid aria prop `aria-foo` on <p> tag.'],
  [{ariaLabel: 'a'}, 'Invalid ARIA attribute `ariaLabel`. Did you mean `aria-label`?'],
  [{'aria-Label': 'a'}, 'Unknown ARIA attribute `aria-Label`. Did you mean `aria-label`?'],
  [{style: {'font-size': 1}}, 'Unsupported style property font-size. Did you mean fontSize?'],
  [{style: {webkitFlex: 'a'}}, 'Unsupported vendor-prefixed style property webkitFlex.'],
  [{style: {top: '1px;'}}, "Style property values shouldn't contain a semicolon."],
  [{style: {width: NaN}}, '`NaN` is an invalid value for the `width` css style property.'],
  [
    {style: {height: Infinity}},
    '`Infinity` is an invalid value for the `height` css style property.',
  ],
  [
    {onMouseDown: 'a'},
    'Expected `onMouseDown` listener to be a function, instead got a value of `string` type.',
  ],
  [{onMouseUp: false}, 'Expected `onMouseUp` listener to be a function, instead got `false`.'],
];

export const tellsMisuse = (isReversed: boolean, isUpdate: boolean) =>
  law(() => {
    for (const [props, text] of isReversed ? [...cases].reverse() : cases) {
      const root = createRoot();
      if (isUpdate) root.render(h('p'));
      const warnings = root.render(h('p', props));
      const name = Object.keys(props)[0];
      if (
        text === '' ? warnings.length > 0 : warnings.length !== 1 || !warnings[0]!.startsWith(text)
      )
        throw new Error(`${name}: ${warnings.join(' | ')}, not ${text}`);
      root.unmount();
      const again = createRoot();
      // React tells of a listener that is no function each time.
      if (again.render(h('p', props)).length > 0 && !text.startsWith('Expected'))
        throw new Error(`${name} is told twice`);
      again.unmount();
    }
  });
export const holds = () => getProblem() === '';
