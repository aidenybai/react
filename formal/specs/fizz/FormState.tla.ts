// Forms that are posted before the page has hydrated: the state of the action goes back to the
// `useActionState` whose form was posted, and to no other.
// The permalinks differ, because "if the same permalink is passed to multiple useActionStates",
// Fizz passes the state to all of them, as a comment in `useActionState` says.
// @mutant react-server/src/ReactFizzHooks.js :: if (postbackKey === nextPostbackStateKey) { => if (true) {
// @mutant react-server/src/ReactFizzHooks.js :: const actionStateHookIndex = actionStateCounter++; => const actionStateHookIndex = 0;
import {check} from '../../src/World.ts';
import {isFirst} from './Law.ts';
import {h, React, Render, world} from './Fizz.ts';
import {Browser, type BrowserNode} from './Browser.ts';

/** The fields that a server action adds to its form, as the bundler's runtime does. */
class Fields {
  private readonly entries: Array<[string, string]> = [];
  append(name: string, value: string): void {
    this.entries.push([name, value]);
  }
  forEach(run: (value: string, name: string) => void, self?: unknown): void {
    for (const [name, value] of this.entries) run.call(self, value, name);
  }
}

const createServerAction = (id: string, bound: ReadonlyArray<string> = []): any => {
  const action: any = () => {};
  action.$$FORM_ACTION = (prefix: string) => {
    const data = new Fields();
    data.append(`$ACTION_REF_${prefix}`, '');
    data.append(`$ACTION_ID`, id);
    data.append(`$ACTION_BOUND`, bound.join());
    return {name: `$ACTION_REF_${prefix}`, method: 'POST', encType: 'multipart/form-data', data};
  };
  action.$$IS_SIGNATURE_EQUAL = (other: string, arity: number) =>
    other === id && arity === bound.length;
  action.bind = (_: unknown, ...more: Array<string>) => createServerAction(id, [...bound, ...more]);
  return action;
};

type Link = 'none' | 'links';

/** Two hooks in one component, whose actions are the same function. */
const Forms = ({name, action, link}: {name: string; action: any; link: Link}) => {
  const [first, submitFirst] = React.useActionState(
    action,
    `${name}1`,
    link === 'links' ? `/${name}/1` : undefined,
  );
  const [second, submitSecond] = React.useActionState(
    action,
    `${name}2`,
    link === 'links' ? `/${name}/2` : undefined,
  );
  return [
    h('form', {key: 1, action: submitFirst, title: first}),
    h('form', {key: 2, title: second}, h('button', {formAction: submitSecond})),
  ];
};

const render = (link: Link, isSame: boolean, formState: unknown): string => {
  const one = createServerAction('one');
  const other = isSame ? one : createServerAction('other');
  const stream = Render.start(
    h(
      'main',
      null,
      h(Forms, {name: 'a', action: one, link}),
      h('div', null, h(Forms, {name: 'b', action: other, link})),
      ['c', 'd'].map(name => h(Forms, {key: name, name, action: other, link})),
    ),
    {formState, prefix: 'p-'},
  );
  world.settle();
  stream.flow();
  check(stream.ended === 'closed', 'the stream has not ended');
  return stream.output;
};

const read = (html: string): Array<BrowserNode> =>
  new Browser(html).document.elements.filter(element => element.tagName === 'FORM');

/** What a browser posts for this form. */
const post = (form: BrowserNode): Record<string, string> =>
  Object.fromEntries(
    form.elements
      .filter(element => element.tagName === 'INPUT')
      .map(({attributes}) => [attributes.name, attributes.value]),
  );

export const stateGoesBackToItsHook = (
  index: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7,
  link: Link,
  isSame: boolean,
) => {
  if (!isFirst()) return;
  const before = render(link, isSame, null);
  const forms = read(before);
  check(forms.length === 8, 'the forms');
  check(!before.includes('<!--F'), 'marks without a state');

  const fields = post(forms[index]);
  const keys = forms.map(form => post(form).$ACTION_KEY);
  check(new Set(keys).size === 8, 'two hooks have one key');
  check(fields.$ACTION_BOUND === forms[index].attributes.title, 'the state is bound to the action');
  const {attributes} = index % 2 === 0 ? forms[index] : forms[index].elements[0];
  const target = attributes[index % 2 === 0 ? 'action' : 'formAction'] ?? '';
  const name = 'abcd'[index >> 1];
  check(target === (link === 'links' ? `/${name}/${(index % 2) + 1}` : ''), 'the permalink');

  const after = render(link, isSame, ['posted', fields.$ACTION_KEY, fields.$ACTION_ID, 0]);
  read(after).forEach((form, other) => {
    const wanted = other === index ? 'posted' : forms[other].attributes.title;
    check(form.attributes.title === wanted, 'the state of a form');
  });
  // One mark for each hook, for the client to find the state again.
  const marks = [...after.matchAll(/<!--(F!?)-->/g)].map(match => match[1]);
  check(marks.length === 8 && marks.filter(mark => mark === 'F!').length === 1, 'the marks');
  check(marks.indexOf('F!') === index, 'the mark of the hook');
};
