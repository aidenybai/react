// Warnings of development about more than one prop, for all sets of them: each wrong prop has a name in
// one, and no right one has. An update of `style` is told of when it leaves another style than a new
// element would have, since "mixing shorthand and non-shorthand properties can lead to styling bugs",
// for all pairs of 27 styles in two orders. And what React says to values that can't be a string.
// @mutant react-dom-bindings/src/shared/ReactDOMInvalidARIAHook.js :: } else if (invalidProps.length > 1) { => } else if (invalidProps.length > 2) {
// @mutant react-dom-bindings/src/client/CSSPropertyOperations.js :: if (correctOriginalKey && originalKey !== correctOriginalKey) { => if (correctOriginalKey && originalKey < correctOriginalKey) {
// @mutant react-dom-bindings/src/shared/ReactDOMResourceValidation.js :: if (disabled != null) includedProps.push('`disabled`'); => void 0;
import {getProblem, law} from '../../src/dom-laws.ts';
import {createRoot, h} from '../../src/dom-dev.ts';

const getSets = <T>(all: ReadonlyArray<T>): ReadonlyArray<ReadonlyArray<T>> =>
  [...Array(1 << all.length).keys()].map(set => all.filter((_, index) => set & (1 << index)));
const warn = (type: string, props: object): ReadonlyArray<string> => {
  const root = createRoot();
  const warnings = root.render(h(type, props));
  root.unmount();
  return warnings;
};
const check = (isRight: boolean, what: string, warnings: ReadonlyArray<string>) => {
  if (!isRight) throw new Error(`${what}: ${warnings.join(' | ')}`);
};

export const namesEachWrongProp = () =>
  law(() => {
    // React tells of a name once, so each set has names of its own.
    getSets(['a', 'b', 'c']).forEach((set, number) => {
      const props: Record<string, unknown> = {'aria-label': 'a', title: 'a'};
      const wrong = set.flatMap(name => [`aria-${name}${number}`, `${name}Prop${number}`]);
      for (const name of wrong) props[name] = 'a';
      const warnings = warn('p', props);
      const named = warnings.flatMap(text => text.match(/`[^`]+`/g) ?? []);
      const isRight = wrong.every(name => named.includes(`\`${name}\``));
      check(isRight && !named.some(name => /label|title/.test(name)), `${wrong}`, warnings);
    });
    const listen = () => {};
    const wrong = {onLoad: listen, onError: listen, disabled: false};
    for (const set of getSets(Object.keys(wrong) as Array<keyof typeof wrong>)) {
      const props: Record<string, unknown> = {rel: 'stylesheet', href: `a${set}`, precedence: 'a'};
      for (const name of set) props[name] = wrong[name];
      const warnings = warn('link', props);
      const isRight =
        // Only with a handler: https://react.dev/reference/react-dom/components/link lets `disabled` be.
        set.every(name => name === 'disabled')
          ? warnings.length === 0
          : warnings.length === 1 &&
            Object.keys(wrong).every(
              name => warnings[0]!.includes(`\`${name}\``) === set.includes(name as any),
            );
      check(isRight, `<link> with ${set}`, warnings);
    }
    const text = '`value` prop on `select` should not be null. Consider using an empty array';
    const told = warn('select', {multiple: true, value: null, onChange: listen});
    check(told.length === 1 && told[0]!.startsWith(text), 'multiple', told);
  });

/** For `style` a `toString` that throws gives an error without the name: the check for `;` calls it. */
export const tellsOfValuesThatThrow = () =>
  law(() => {
    const value = {
      // Like Temporal's: a template string takes `toString`, and `'' + value` this one.
      valueOf() {
        throw new TypeError('no text');
      },
      toString: () => 'a',
    };
    for (const [type, props, name] of [
      ['p', {title: value}, 'The provided `title` attribute is an unsupported type'],
      ['a', {href: value}, 'The provided `href` attribute is an unsupported type'],
      ['p', {style: {color: value}}, 'The provided `color` CSS property is an unsupported type'],
      ['input', {defaultValue: value}, 'Form field values (value, checked, defaultValue, or'],
    ] as const) {
      const warnings = warn(type, props);
      const isRight =
        warnings.some(text => text.startsWith(name)) &&
        warnings.some(text => text === 'Error: no text');
      check(isRight, name, warnings);
    }
  });

type Styles = Record<string, string>;
/** What `border` and so on mean for the side at the top and for the others. */
const longhands: Record<string, ReadonlyArray<string>> = {
  border: ['top', 'other', 'width'],
  borderColor: ['top', 'other'],
  borderTopColor: ['top'],
};
const names = Object.keys(longhands);
const getStyles = (order: ReadonlyArray<string>): ReadonlyArray<Styles> =>
  order.reduce<ReadonlyArray<Styles>>(
    (all, name) =>
      all.flatMap(styles => [styles, {...styles, [name]: 'red'}, {...styles, [name]: 'blue'}]),
    [{}],
  );
const assign = (computed: Styles, name: string, value: string) => {
  for (const longhand of longhands[name]!)
    computed[longhand] = longhand === 'width' && value !== '' ? 'medium' : value;
};
const getComputed = (steps: ReadonlyArray<readonly [string, string]>): string => {
  const computed: Styles = {top: '', other: '', width: ''};
  for (const [name, value] of steps) assign(computed, name, value);
  return Object.values(computed).join();
};
export const tellsOfConflictingStyles = () =>
  law(() => {
    const root = createRoot();
    for (const order of [names, [...names].reverse()])
      for (const before of getStyles(order))
        for (const after of getStyles(order)) {
          root.render(h('p', {style: before}));
          const warnings = root.render(h('p', {style: after}));
          const removed = Object.keys(before).filter(name => !(name in after));
          const changed = Object.keys(after).filter(name => after[name] !== before[name]);
          const updated = getComputed([
            ...Object.entries(before),
            ...removed.map(name => [name, ''] as const),
            ...changed.map(name => [name, after[name]!] as const),
          ]);
          const isSame = updated === getComputed(Object.entries(after));
          const isMixed = new Set([...Object.keys(before), ...Object.keys(after)]).size > 1;
          const isRight = isSame ? isMixed || warnings.length === 0 : warnings.length > 0;
          check(isRight, `${JSON.stringify(before)} to ${JSON.stringify(after)}`, warnings);
        }
    root.unmount();
  });
export const holds = () => getProblem() === '';
