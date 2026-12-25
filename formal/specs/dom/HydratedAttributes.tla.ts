// Hydration of a link whose attributes the server had otherwise. "React will not attempt to patch
// mismatched attribute values" (react.dev, `hydrateRoot`), so those of the server stay, and so does
// the element, which gets the listener. A render with other props then writes what differs from the
// client's props before. DevHydratedAttributes checks that development tells of the difference.
// @mutant react-dom-bindings/src/client/ReactDOMComponentTree.js :: (node       )[internalPropsKey] = props; => void 0;
import {areSame, getAttributes, pool, toHtml} from '../../src/dom-attributes.ts';
import {getProblem, law} from '../../src/dom-laws.ts';
import {act, h, hydrateRoot, world} from '../../src/dom.ts';

const checks = (server: number, client: number, next: number) => {
  const fail = (text: string) => {
    throw new Error(`${server} ${client} ${next}: ${text}`);
  };
  let clicks = 0;
  const onClick = () => {
    clicks++;
  };
  const [, sent] = pool[server]!;
  const [props, wanted] = pool[client]!;
  const [nextProps, nextWanted] = pool[next]!;
  const root = hydrateRoot(toHtml(sent), h('a', {...props, onClick}, 'x'));
  const node = root.container.firstChild;
  world.settle();
  if (root.container.firstChild !== node || root.errors.length > 0) fail('did not hydrate');
  if (!areSame(getAttributes(node), sent)) fail(`has ${JSON.stringify(getAttributes(node))}`);
  world.event(() => node.click());
  if (clicks !== 1) fail('has no listener');
  act(() => root.render(h('a', {...nextProps, onClick}, 'x')));
  world.settle();
  const has = getAttributes(node);
  for (const name of new Set([
    ...Object.keys(sent),
    ...Object.keys(wanted),
    ...Object.keys(nextWanted),
  ])) {
    // Each declaration of a style is written on its own.
    if (name === 'style' && !areSame({style: sent.style ?? ''}, {style: wanted.style ?? ''}))
      continue;
    const expected = wanted[name] === nextWanted[name] ? sent[name] : nextWanted[name];
    if (has[name] !== expected) fail(`${name} is ${has[name]}, not ${expected}`);
  }
  act(() => root.unmount());
  world.settle();
};

export const keepsAttributes = () =>
  law(() => {
    for (let server = 0; server < pool.length; server++)
      for (let client = 0; client < pool.length; client++)
        checks(server, client, (server * 5 + client * 3 + 1) % pool.length);
  });
export const holds = () => getProblem() === '';
