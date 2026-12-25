// The instructions that ship as strings do what the source does that they are built from.
// @mutant react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInstructionSetShared.js :: suspenseNode.data = SUSPENSE_FALLBACK_START_DATA; => suspenseNode.data = '$';
import {check} from '../../src/World.ts';
import {isFirst} from './Law.ts';
import {Await, Deferred, h, React, Render, Throw, world} from './Fizz.ts';
import {Browser, show} from './Browser.ts';

const {Suspense} = React as any;
type Part = 'outer' | 'inner' | 'sibling';
type Order = 'outer inner sibling' | 'inner outer sibling' | 'sibling inner outer';
type Failure = 'none' | 'outer' | 'inner' | 'sibling';

/** The document that is written while the parts settle in this order. */
const render = (order: Order, failure: Failure, isLarge: boolean): string => {
  const waits = {outer: new Deferred(), inner: new Deferred(), sibling: new Deferred()};
  const boundary = (part: Part, ...children: Array<any>) =>
    h(
      Suspense,
      {fallback: h('i', null, `wait for ${part}`)},
      h(
        Await,
        {on: waits[part]},
        h('p', null, isLarge ? part.repeat(120) : part, ...children),
        part === failure && h(Throw, {error: new Error(part)}),
      ),
    );
  const stream = Render.start(
    h('main', null, boundary('outer', boundary('inner')), 'text', boundary('sibling')),
  );
  for (const part of ['', ...order.split(' ')]) {
    if (part !== '') waits[part as Part].resolve();
    world.settle();
    if (!stream.isFlowing && stream.ended === 'open') stream.flow();
  }
  check(stream.ended === 'closed', 'the stream has not ended');
  return stream.output;
};

export const stringsDoWhatTheSourceDoes = (order: Order, failure: Failure, isLarge: boolean) => {
  if (!isFirst()) return;
  const html = render(order, failure, isLarge);
  for (const eager of [true, false]) {
    const source = new Browser(html, {eager});
    const strings = new Browser(html, {eager, code: true});
    check(source.problems.length === 0, `the source: ${source.problems}`);
    check(strings.problems.length === 0, `the strings: ${strings.problems}`);
    const documents = [source, strings].map(({document}) => show(document, {markers: true}));
    check(documents[0] === documents[1], 'the documents differ');
  }
};
