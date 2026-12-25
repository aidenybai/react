// In development hydration tells of attributes that differ, exactly when those of the server aren't
// the ones that the client's props give. With `suppressHydrationWarning` it
// tells of nothing. The attributes stay in each case, as HydratedAttributes checks in production. The
// diff in the text marks the attributes that differ and no others, with the values of the client at `+`
// and those of the server at `-`. The text in the element is left out, which has a mark by mistake:
// repros/bugs/dom-hydration-diff-marks-same-text.ts.
// @mutant react-reconciler/src/ReactFiberHydrationDiffs.js :: removed(indent + 1) + propName + '=' + serverPropValue + '\n'; => '';
// @mutant react-dom-bindings/src/client/ReactDOMComponent.js :: extraAttributes.add(attributes[i].name); => void 0;
import {areSame, getAttributes, pool, toHtml} from '../../src/dom-attributes.ts';
import {getProblem, law} from '../../src/dom-laws.ts';
import {h, hydrate} from '../../src/dom-dev.ts';

const text = "A tree hydrated but some attributes of the server rendered HTML didn't match";

type Attributes = Readonly<Record<string, string>>;
/** What the lines with this mark have, such as `title="a"`: values as text, and names as in HTML. */
const getMarked = (warning: string, mark: string): Attributes => {
  const marked: Record<string, string> = {};
  for (const line of warning.split('\n')) {
    const match = /^([+-]) +([\w-]+)=(?:\{(.*)\}|(".*"))$/.exec(line);
    if (match === null || match[1] !== mark) continue;
    const name = match[2] === 'className' ? 'class' : match[2]!.toLowerCase();
    const value = match[3] ?? match[4]!;
    // An attribute that isn't there is `null`, and no style is `{}`.
    if (value === 'null' || value === '{}') continue;
    marked[name] = /^"/.test(value) ? JSON.parse(value) : value;
  }
  return marked;
};
/** `{color:"red",marginTop:1}` and `color:red;margin-top:1px` as the same text. */
const simplify = (name: string, value: string | undefined): string | undefined =>
  name === 'style'
    ? value
        ?.replace(/[{}"]|px/g, '')
        .replace(/,/g, ';')
        .replace(/marginTop/, 'margin-top')
    : // `hidden` and `download` are true in props and '' in HTML.
    ['hidden', 'download'].includes(name) && value === 'true'
    ? ''
    : value;
const isDiff = (warning: string, sent: Attributes, own: Attributes): boolean => {
  const [added, removed] = [getMarked(warning, '+'), getMarked(warning, '-')];
  const names = new Set([sent, own, added, removed].flatMap(Object.keys));
  return [...names].every(name => {
    const isSame = sent[name] === own[name];
    return (
      simplify(name, added[name]) === (isSame ? undefined : simplify(name, own[name])) &&
      simplify(name, removed[name]) === (isSame ? undefined : simplify(name, sent[name]))
    );
  });
};

const checks = (server: number, client: number, isSuppressed: boolean, isTold: boolean) => {
  const [, sent] = pool[server]!;
  const [props, own] = pool[client]!;
  const {root, warnings} = hydrate(
    toHtml(sent),
    h('a', isSuppressed ? {...props, suppressHydrationWarning: true} : props, 'x'),
  );
  const isRight = isTold
    ? warnings.length === 1 && warnings[0]!.startsWith(text)
    : warnings.length === 0;
  if (!isRight)
    throw new Error(`${server} ${client} ${isSuppressed}: told ${warnings.join(' | ')}`);
  if (isTold && !isDiff(warnings[0]!, sent, own))
    throw new Error(`${server} ${client}: diff ${warnings[0]!.slice(warnings[0]!.indexOf('<a'))}`);
  if (!areSame(getAttributes(root.container.firstChild), sent))
    throw new Error(`${server} ${client} ${isSuppressed}: changed the attributes`);
  root.unmount();
};

export const tellsOfDifference = () =>
  law(() => {
    for (let server = 0; server < pool.length; server++)
      for (let client = 0; client < pool.length; client++) {
        checks(server, client, false, !areSame(pool[server]![1], pool[client]![1]));
        checks(server, client, true, false);
      }
  });
export const holds = () => getProblem() === '';
