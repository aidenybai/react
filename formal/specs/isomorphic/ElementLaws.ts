/** The laws of elements, for each build: tla-ts can't load a module of two targets in one check. */
import {check} from '../../src/World.ts';

export type Key = 'absent' | 'undefined' | 'null' | 'text' | 'number' | 'empty';
export type Prop = 'absent' | 'undefined' | 'null' | 'one' | 'two';
export type Children = 0 | 1 | 2;

interface Build {
  readonly isDev: boolean;
  readonly jsx: any;
  readonly createElement: any;
  readonly cloneElement: any;
  readonly isValidElement: any;
}

const values: any = {
  undefined: undefined,
  null: null,
  text: 'k',
  number: 7,
  empty: '',
  one: {current: 1},
  two: {current: 2},
};
/** What a key given as `Key` becomes. */
const strings: Record<Key, string | null> = {
  absent: null,
  undefined: null,
  null: 'null',
  text: 'k',
  number: '7',
  empty: '',
};
const children = [{}, {}];
const Type = () => null;

const object = (fields: Record<string, Key | Prop>) => {
  const result: any = {};
  for (const name in fields) if (fields[name] !== 'absent') result[name] = values[fields[name]];
  return result;
};

/** The names and values that a component sees, in order. */
const same = (a: any, b: any) => {
  const names = Object.keys(a);
  return names.join() === Object.keys(b).join() && names.every(name => Object.is(a[name], b[name]));
};
const childrenProp = (count: Children) =>
  count === 0 ? {} : {children: count === 1 ? children[0] : children};
const sameProps = (a: any, b: any) => {
  const {children: childrenA, ...restA} = a;
  const {children: childrenB, ...restB} = b;
  const isSame =
    Array.isArray(childrenA) && Array.isArray(childrenB)
      ? same(childrenA, childrenB)
      : childrenA === childrenB;
  return isSame && 'children' in a === 'children' in b && same(restA, restB);
};

export const makeLaws = ({isDev, jsx, createElement, cloneElement, isValidElement}: Build) => {
  /** "The key is not a prop", a ref is one, and the last key wins. */
  const jsxTakesTheKeyOut = (spread: Key, key: Key, ref: Prop, a: Prop) => {
    const config = object({a, key: spread, ref});
    const element = jsx(Type, config, values[key]);
    check(element.type === Type, 'type');
    const spreads = config.key !== undefined;
    check(element.key === strings[spreads ? spread : key], `key ${element.key}`);
    check(sameProps(element.props, object({a, ref})), 'props');
    check(element.props.key === undefined, 'The key is a prop');
    check(element.ref === (values[ref] ?? null), 'element.ref');
  };

  /** `createElement` gives the element that the compiled JSX gives. */
  const createsWhatJsxDoes = (key: Key, ref: Prop, a: Prop, count: Children) => {
    const config = object({key, ref, a});
    const copy = {...config};
    const element = createElement(Type, config, ...children.slice(0, count));
    const other = jsx(Type, {...object({ref, a}), ...childrenProp(count)}, values[key]);
    check(element.key === other.key && element.type === other.type, 'key and type');
    check(sameProps(element.props, other.props), 'props');
    check(same(config, copy), 'It changes its argument');
  };

  /** A default prop replaces `undefined` and nothing else. */
  const usesDefaultProps = (a: Prop, b: Prop) => {
    const WithDefaults: any = () => null;
    WithDefaults.defaultProps = {a: 'default a', b: undefined};
    const {props} = createElement(WithDefaults, object({a, b}));
    check(props.a === (values[a] === undefined ? 'default a' : values[a]), 'a');
    check(props.b === values[b], 'b');
  };

  /**
   * "The original element's props, overridden by the ones you pass." A key or a
   * ref that is `undefined` keeps the original one.
   */
  const clones = (
    key: Exclude<Key, 'number' | 'null'>,
    newKey: Key,
    ref: Prop,
    newRef: Prop,
    count: Children,
  ) => {
    const original = createElement(Type, object({key, ref, a: 'one', b: 'one'}), 'child');
    const before = {...original.props};
    const config = object({key: newKey, ref: newRef, a: 'two', c: 'undefined'});
    const clone = cloneElement(original, config, ...children.slice(0, count));
    check(isValidElement(clone) && clone.type === Type, 'type');
    check(clone.key === (values[newKey] === undefined ? strings[key] : strings[newKey]), 'key');
    const expected = {
      ...before,
      ...(values[newRef] === undefined ? {} : {ref: values[newRef]}),
      a: values.two,
      c: undefined,
      ...childrenProp(count),
    };
    const names = Object.keys(expected);
    check(names.length === Object.keys(clone.props).length, 'The names of the props');
    for (const name of names) {
      if (name !== 'children') check(clone.props[name] === (expected as any)[name], name);
    }
    check(
      sameProps({children: (expected as any).children}, {children: clone.props.children}),
      'children',
    );
    check(same(original.props, before), 'It changes the original');
  };

  /** `cloneElement(element)` is an equal element. */
  const clonesToTheSame = (key: Key, ref: Prop, config: 'null' | 'undefined') => {
    const original = createElement(Type, object({key, ref}), 1, 2);
    const clone = cloneElement(original, values[config]);
    check(clone !== original && clone.key === original.key && clone.ref === original.ref, 'key');
    check(same(clone.props, original.props), 'props');
  };

  /** An element of a development build can't change. */
  const freezes = (key: Key, ref: Prop, count: Children) => {
    const element = createElement(Type, object({key, ref}), ...children.slice(0, count));
    check(Object.isFrozen(element) === isDev && Object.isFrozen(element.props) === isDev, 'frozen');
    check(count < 2 || Object.isFrozen(element.props.children) === isDev, 'frozen children');
  };

  const knowsElements = (kind: 'element' | 'object' | 'null' | 'text' | 'parsed') => {
    const element = createElement('i');
    // JSON can't have the symbol that marks an element.
    const parsed = JSON.parse(JSON.stringify({...element, $$typeof: 'react.transitional.element'}));
    const value = {element, object: {}, null: null, text: 'i', parsed}[kind];
    check(isValidElement(value) === (kind === 'element'), kind);
  };

  const rejectsNothing = (value: 'null' | 'undefined') => {
    let message = '';
    try {
      cloneElement(values[value]);
    } catch (error: any) {
      message = error.message;
    }
    check(message.includes(`you passed ${value}`), message);
  };

  return {
    jsxTakesTheKeyOut,
    createsWhatJsxDoes,
    usesDefaultProps,
    clones,
    clonesToTheSame,
    freezes,
    knowsElements,
    rejectsNothing,
  };
};
