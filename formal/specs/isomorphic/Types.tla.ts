// @mutant react-is/src/ReactIs.js :: return typeOf(object) === REACT_LAZY_TYPE; => return typeOf(object) === REACT_MEMO_TYPE;
// @mutant react-is/src/ReactIs.js :: type.$$typeof === REACT_CONSUMER_TYPE || => false ||
// @mutant shared/getComponentNameFromType.js :: return functionName !== '' ? `${wrapperName}(${functionName})` : wrapperName; => return wrapperName;
// @mutant react/src/ReactForwardRef.js :: if (!render.name && !render.displayName) { => if (!render.displayName) {
// @mutant react/src/ReactMemo.js :: compare: compare === undefined ? null : compare, => compare: null,
// @mutant react/src/ReactContext.js :: _currentValue2: defaultValue, => _currentValue2: undefined,
import './DevHost.ts';
import {check} from '../../src/World.ts';
import * as Is from '../../.source/isomorphic-dev/packages/react-is/src/ReactIs.js';
import * as React from '../../.source/isomorphic-dev/packages/react/src/ReactClient.js';
import getComponentNameFromType from '../../.source/isomorphic-dev/packages/shared/getComponentNameFromType.js';
import * as InstanceMap from '../../.source/isomorphic-dev/packages/shared/ReactInstanceMap.js';

type Kind =
  | 'Fragment'
  | 'Profiler'
  | 'StrictMode'
  | 'Suspense'
  | 'SuspenseList'
  | 'ViewTransition'
  | 'ContextProvider'
  | 'ContextConsumer'
  | 'ForwardRef'
  | 'Memo'
  | 'Lazy'
  | 'host'
  | 'function'
  | 'class';
type Name = 'none' | 'name' | 'displayName' | 'both';
type Wrapper = 'forwardRef' | 'memo' | 'lazy' | 'context' | 'consumer';

const kinds = [
  'Fragment',
  'Profiler',
  'StrictMode',
  'Suspense',
  'SuspenseList',
  'ViewTransition',
  'ContextProvider',
  'ContextConsumer',
  'ForwardRef',
  'Memo',
  'Lazy',
  'Portal',
] as const;
const {createContext, createElement, forwardRef, lazy, memo} = React as any;
const context = createContext('default');
const Component = (_props: any, _ref: any) => null;
class ClassComponent extends (React as any).Component {}
let warnings = 0;
console.error = () => void warnings++;
console.warn = () => void warnings++;

const makeType = (kind: Kind): any =>
  ({
    Fragment: React.Fragment,
    Profiler: React.Profiler,
    StrictMode: React.StrictMode,
    Suspense: React.Suspense,
    SuspenseList: (React as any).unstable_SuspenseList,
    ViewTransition: React.ViewTransition,
    ContextProvider: context.Provider,
    ContextConsumer: context.Consumer,
    ForwardRef: forwardRef(Component),
    Memo: memo(Component),
    Lazy: lazy(() => ({then() {}} as any)),
    host: 'i',
    function: Component,
    class: ClassComponent,
  }[kind]);

/** "Lets you check if a value is a React element of the given type": one kind, and no other. */
export const tellsElementsApart = (kind: Kind) => {
  const type = makeType(kind);
  const element = createElement(type);
  // `Activity` isn't in the list: react/react#38384.
  check(Is.isValidElementType(type), `${kind} is a type`);
  check(Is.isElement(element) && !Is.isElement(type), 'isElement');
  for (const other of kinds) {
    if (other === 'SuspenseList' || other in Is) {
      const test = (Is as any)[`is${other}`];
      if (test !== undefined) check(test(element) === (other === kind), `${kind} is${other}`);
    }
  }
  const isPlain = kind === 'host' || kind === 'function' || kind === 'class';
  const constant = isPlain ? Is.Element : (Is as any)[kind];
  if (kind !== 'ViewTransition') check(Is.typeOf(element) === constant, `typeOf ${kind}`);
};

export const rejectsOtherTypes = (
  value: 'null' | 'undefined' | 'number' | 'boolean' | 'object' | 'array' | 'element',
) => {
  const type = {
    null: null,
    undefined: undefined,
    number: 1,
    boolean: true,
    object: {},
    array: [],
    element: createElement('i'),
  }[value];
  check(!Is.isValidElementType(type), value);
  if (value !== 'element') {
    check(Is.typeOf(type) === undefined, 'typeOf');
    check(
      kinds.every(kind => (Is as any)[`is${kind}`]?.(type) !== true),
      'A kind',
    );
  }
};

const component = (name: Name) => {
  // An arrow function in a call has no name.
  const type: any = (render => render)((_props: any, _ref: any) => null);
  if (name === 'name' || name === 'both') Object.defineProperty(type, 'name', {value: 'Name'});
  if (name === 'displayName' || name === 'both') type.displayName = 'Display';
  return type;
};
const shown = (name: Name) => (name === 'none' ? null : name === 'name' ? 'Name' : 'Display');

/** "A component's `displayName`, or else its name", in wrappers too. */
export const namesWrappers = (wrapper: Wrapper, name: Name, isNamed: boolean, isTwice: boolean) => {
  const inner = component(name);
  let type: any;
  let expected: string | null;
  if (wrapper === 'forwardRef') {
    type = forwardRef(inner);
    expected = name === 'none' ? 'ForwardRef' : `ForwardRef(${shown(name)})`;
  } else if (wrapper === 'memo') {
    type = memo(inner);
    expected = shown(name) ?? 'Memo';
  } else if (wrapper === 'lazy') {
    type = lazy(() => ({then: (resolve: any) => resolve({default: inner})}));
    expected = shown(name);
  } else {
    const made = createContext(null);
    if (isNamed) made.displayName = 'Outer';
    const base = isNamed ? 'Outer' : 'Context';
    type = wrapper === 'context' ? made : made.Consumer;
    expected = wrapper === 'context' ? base : `${base}.Consumer`;
  }
  if (isNamed && (wrapper === 'forwardRef' || wrapper === 'memo')) {
    type.displayName = 'Outer';
    expected = 'Outer';
    // Only an inner function without a name takes the one of its wrapper.
    check(getComponentNameFromType(inner) === (shown(name) ?? 'Outer'), 'The inner name');
  }
  if (isTwice) type = memo(type);
  check(
    getComponentNameFromType(type) === (isTwice ? expected ?? 'Memo' : expected),
    `${expected}`,
  );
};

export const namesBuiltIns = (kind: Kind | 'Activity' | 'null' | 'number') => {
  const type =
    kind === 'Activity'
      ? React.Activity
      : kind === 'null'
      ? null
      : kind === 'number'
      ? 1
      : makeType(kind);
  const expected: Record<string, string | null> = {
    ContextProvider: 'Context',
    ContextConsumer: 'Context.Consumer',
    ForwardRef: 'ForwardRef(Component)',
    Memo: 'Component',
    Lazy: null,
    host: 'i',
    function: 'Component',
    class: 'ClassComponent',
    null: null,
    number: null,
  };
  const name = kind in expected ? expected[kind] : kind;
  check(getComponentNameFromType(type) === name, `${kind} has the name ${name}`);
};

/** Each call gives a new object, with what the renderer reads. */
export const makesTypes = (value: 'null' | 'function' | 'undefined') => {
  const compare = value === 'null' ? null : value === 'undefined' ? undefined : () => true;
  const type = memo(Component, compare);
  check(type.compare === (compare ?? null) && type.type === Component, 'memo');
  check(memo(Component) !== memo(Component), 'A new type');
  const made = createContext(compare);
  check(made._currentValue === compare && made._currentValue2 === compare, 'The default value');
  check(made.Provider === made && made.Consumer._context === made, 'Provider and Consumer');
  const ref = (React as any).createRef();
  ref.current = compare;
  check((React as any).createRef().current === null && ref.current === compare, 'createRef');
  const instance = {};
  InstanceMap.set(instance, compare);
  check(InstanceMap.get(instance) === compare, 'ReactInstanceMap');
};

/** The mistakes that the docs name get a warning, and the rest doesn't. */
export const warnsAboutArguments = (
  kind: 'null' | 'memo' | 'oneParameter' | 'twoParameters' | 'defaultProps' | 'noParameters',
) => {
  const withDefaults: any = (_props: any, _ref: any) => null;
  withDefaults.defaultProps = {};
  const render = {
    null: null,
    memo: memo(Component),
    oneParameter: (_props: any) => null,
    twoParameters: Component,
    defaultProps: withDefaults,
    noParameters: () => null,
  }[kind];
  warnings = 0;
  forwardRef(render);
  check(warnings === (kind === 'twoParameters' || kind === 'noParameters' ? 0 : 1), 'forwardRef');
  warnings = 0;
  memo(render);
  check(warnings === (kind === 'null' ? 1 : 0), 'memo');
  warnings = 0;
};
