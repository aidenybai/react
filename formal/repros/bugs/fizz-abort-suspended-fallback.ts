// react.dev says of `abort` of renderToPipeableStream: "Lets you abort server rendering and render
// the rest on the client", and "React will flush the remaining loading fallbacks as HTML". While the fallback of
// a boundary suspends and its content has no work left, `abort` does nothing: no callback runs, and
// the response never ends. The content has no work left when it failed, or when it is ready and over
// 500 bytes, so that it may be sent after the fallback.
//
// The tasks of the fallback are only in `boundary.fallbackAbortableTasks`, which `abort` reaches
// through a task of the boundary's content. There is none left. See `abort` and `finishAbort` in ReactFizzServer.js.
// Related: https://github.com/react/react/issues/37178 is about a parent boundary that never completes.
import {Writable} from 'node:stream';
import {createElement as h, Suspense, use} from 'react';
import {renderToPipeableStream} from 'react-dom/server';

const never = new Promise(() => {});
const Fallback = () => use(never) as any;

const Broken = () => {
  throw new Error('broken');
};

const render = (content: any): Promise<Array<string>> =>
  new Promise(resolve => {
    const events: Array<string> = [];
    const log = (name: string) => () => {
      events.push(name);
    };
    const destination = new Writable({
      write(_chunk, _encoding, done) {
        done();
      },
      final(done) {
        events.push('end');
        done();
      },
    });
    const {pipe, abort} = renderToPipeableStream(
      h('main', null, h(Suspense, {fallback: h(Fallback)}, content)),
      {
        onShellReady: log('onShellReady'),
        onShellError: log('onShellError'),
        onAllReady: log('onAllReady'),
        onError: log('onError'),
      },
    );
    pipe(destination);
    setTimeout(() => abort(new Error('timeout')), 50);
    setTimeout(() => resolve(events), 500);
  });

const wellEnded = (events: Array<string>): boolean =>
  events.includes('end') || events.includes('onShellError');
const small = await render('x');
const large = await render('x'.repeat(600));
const broken = await render(h(Broken));
console.log('content of 1 byte:', small.join(', '));
console.log('content of 600 bytes:', large.join(', ') || 'nothing happened');
console.log('content that failed:', broken.join(', '));
process.exit(wellEnded(large) && wellEnded(broken) ? 0 : 1);
