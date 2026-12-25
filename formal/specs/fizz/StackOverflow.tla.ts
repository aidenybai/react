// A tree that is too deep for the stack: Fizz goes on from the component where the stack ran out, on an
// empty one, and the document is the one of a stack without a limit. If a component needs more than an
// empty stack, that is its error. tla-ts has no such limit itself
// (../../repros/gaps/fizz-stack-overflow.tla.ts), so the components throw what an engine throws.
// @mutant react-server/src/ReactFizzServer.js :: // Rethrow so retryReplayTask can trampoline on stack overflow. => false &&
// @mutant react-server/src/ReactFizzServer.js :: // No progress (e.g. overflow inside the component itself) falls through. => return;
import {check} from '../../src/World.ts';
import {isFirst} from './Law.ts';
import {Browser, show} from './Browser.ts';
import {Await, Deferred, h, React, Render, world} from './Fizz.ts';

type Place = 'none' | 'root' | 'text' | 'row' | 'path' | 'content' | 'nested';
type Times = 'once' | 'always';

const Context = (React as any).createContext('default');
const {Suspense} = React as any;
const names: ReadonlyArray<Place> = ['root', 'text', 'row', 'path', 'content', 'nested'];

const createPage = (first: Place, second: Place, times: Times, wait: Deferred) => {
  const isFull = (name: Place) => {
    const left = overflows.get(name) ?? 0;
    overflows.set(name, left - 1);
    return left > 0;
  };
  const overflows = new Map<Place, number>(
    names.map(name => [name, name === first || name === second ? (times === 'once' ? 1 : 99) : 0]),
  );
  // Without elements around it, so that Fizz is some components further when the stack runs out.
  const Deep = ({name, children}: {name: Place; children?: any}): any => {
    const id = React.useId();
    const value = React.useContext(Context) as string;
    if (isFull(name)) throw new RangeError('Maximum call stack size exceeded');
    return [h('b', {key: 'b'}, name, value, id), h(React.Fragment, {key: 'children'}, children)];
  };
  const Shallow = ({children}: {children?: any}): any =>
    h(Context.Provider, {value: 'provided'}, children);
  const deep = (name: Place, ...children: Array<any>) =>
    h(Shallow, {key: name}, h(Deep, {name}, ...children));
  const boundary = h(
    Suspense,
    {fallback: 'wait'},
    h(Await, {on: wait}, deep('content', h('p', null, deep('nested')))),
  );
  return deep(
    'root',
    h(
      'main',
      null,
      'text',
      deep('text'),
      'more',
      [deep('row'), h('hr', {key: 'hr'})],
      deep('path', boundary),
    ),
  );
};

const read = (html: string): string => {
  const browser = new Browser(html);
  check(browser.problems.length === 0 && !browser.unclosed, 'the document is broken');
  return show(browser.document).replace(/<template[^>]*><\/template>/g, '');
};

const run = (
  mode: 'render' | 'resume',
  first: Place,
  second: Place,
  times: Times,
): {html: string; calls: ReadonlyArray<string>} => {
  const wait = new Deferred();
  if (mode === 'render') {
    const render = Render.start(createPage(first, second, times, wait));
    world.settle();
    if (render.count('onShellReady') > 0) render.flow();
    wait.resolve();
    world.settle();
    return {html: render.output, calls: render.calls};
  }
  // The prerender has all of the stack that it needs, and the request doesn't.
  const prerender = Render.prerender(createPage('none', 'none', times, wait));
  world.settle();
  prerender.abort(new Error('stop'));
  world.settle();
  prerender.flow();
  wait.resolve();
  const resumed = Render.resume(createPage(first, second, times, wait), prerender.postponed);
  world.settle();
  resumed.flow();
  return {html: prerender.output + resumed.output, calls: resumed.calls};
};

const readWhole = (mode: 'render' | 'resume'): string =>
  read(run(mode, 'none', 'none', 'once').html);

export const goesOnWhereItStopped = (
  mode: 'render' | 'resume',
  first: 'none' | 'root' | 'text' | 'row' | 'path' | 'content' | 'nested',
  second: 'none' | 'root' | 'text' | 'row' | 'path' | 'content' | 'nested',
) => {
  if (!isFirst()) return;
  const {html, calls} = run(mode, first, second, 'once');
  check(!calls.some(call => call.startsWith('onError')), 'an error');
  check(read(html) === readWhole(mode), 'the document differs');
};

// Not `nested`, whose boundary has a part that is ready: ../../repros/bugs/fizz-error-after-queued-segment.ts.
export const endsIfNoStackIsEnough = (
  mode: 'render' | 'resume',
  place: 'root' | 'text' | 'row' | 'path' | 'content',
) => {
  if (!isFirst()) return;
  // A request doesn't render these again.
  if (mode === 'resume' && (place === 'text' || place === 'row')) return;
  const {html, calls} = run(mode, place, 'none', 'always');
  check(
    calls.filter(call => call.startsWith('onError')).length === 1,
    'the error is reported once',
  );
  // The shell of a request is there from the prerender, so only the boundary is lost.
  const isBroken = mode === 'render' && place !== 'content';
  check(calls.some(call => call.startsWith('onShellError')) === isBroken, 'the shell');
  if (isBroken) check(html === '', 'a broken shell is written');
  else check(read(html) === readWhole(mode).replace(/<b>content.*<\/p>/, 'wait'), 'the fallback');
};
