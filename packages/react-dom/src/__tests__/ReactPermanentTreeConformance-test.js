/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @emails react-core
 */

'use strict';

let React;
let ReactDOMClient;
let act;
let container;

describe('ReactPermanentTreeConformance', () => {
  beforeEach(() => {
    jest.resetModules();
    React = require('react');
    ReactDOMClient = require('react-dom/client');
    ({act} = require('internal-test-utils'));
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    document.body.removeChild(container);
  });

  it('updates the ref of a Fragment with the same children', async () => {
    const calls = [];
    const refA = inst => calls.push(['A', inst !== null]);
    const refB = inst => calls.push(['B', inst !== null]);
    const children = <p>same</p>;
    function App({useB}) {
      return (
        <React.Fragment ref={useB ? refB : refA}>{children}</React.Fragment>
      );
    }
    const root = ReactDOMClient.createRoot(container);
    await act(() => root.render(<App useB={false} />));
    expect(calls).toEqual([['A', true]]);
    await act(() => root.render(<App useB={true} />));
    expect(calls).toEqual([
      ['A', true],
      ['A', false],
      ['B', true],
    ]);
  });

  it('keeps the parents of what bails out below a changed context', async () => {
    const Theme = React.createContext('light');
    const log = [];
    let setTheme;
    let setBump;
    let setSuspend;
    const data = new Promise(() => {});
    // Inner shares its children when it bails out inside a work fiber parent.
    const innerChildren = (
      <>
        <b>inside</b>
        <i>also</i>
      </>
    );
    const Inner = React.memo(function Inner() {
      return innerChildren;
    });
    function Async() {
      const [s, _s] = React.useState(false);
      setSuspend = _s;
      return s ? React.use(data) : null;
    }
    const inner = <Inner />;
    function App() {
      const [theme, _setTheme] = React.useState('light');
      const [bump, _setBump] = React.useState(0);
      setTheme = _setTheme;
      setBump = _setBump;
      return (
        <div
          onMouseEnter={() => log.push('enter')}
          onMouseLeave={() => log.push('leave')}>
          <Theme value={theme}>
            <React.Suspense fallback="loading">
              <section data-bump={bump}>
                {inner}
                <Async />
              </section>
            </React.Suspense>
          </Theme>
          <em>outside</em>
        </div>
      );
    }
    const root = ReactDOMClient.createRoot(container);
    await act(() => root.render(<App />));
    // The section renders again and Inner bails out, so it shares its children.
    // Then Async suspends, and the new theme is passed on to everything in the
    // boundary.
    await act(() => {
      setTheme('dark');
      setBump(1);
      setSuspend(true);
    });
    await act(() => {
      setSuspend(false);
    });
    // The common parent is found through those pointers.
    const b = container.querySelector('b');
    const em = container.querySelector('em');
    b.dispatchEvent(
      new MouseEvent('mouseout', {
        bubbles: true,
        cancelable: true,
        relatedTarget: em,
      }),
    );
    em.dispatchEvent(
      new MouseEvent('mouseout', {
        bubbles: true,
        cancelable: true,
        relatedTarget: b,
      }),
    );
    expect(log).toEqual([]);
  });

  it('preserves permanent children after partial single-deletion, append, prepend, and 2-swap', async () => {
    const Row = React.memo(function Row({item}) {
      return item.altTag ? (
        <p data-k={item.id}>{item.label}</p>
      ) : (
        <div data-k={item.id}>{item.label}</div>
      );
    });
    function List({items}) {
      return (
        <main>
          {items.map(item => (
            <Row key={item.id} item={item} />
          ))}
        </main>
      );
    }

    const a = {id: 'a', label: 'A', altTag: false};
    const b = {id: 'b', label: 'B', altTag: false};
    const c = {id: 'c', label: 'C', altTag: false};
    const d = {id: 'd', label: 'D', altTag: false};
    const e = {id: 'e', label: 'E', altTag: false};
    const f = {id: 'f', label: 'F', altTag: false};

    const root = ReactDOMClient.createRoot(container);
    await act(() => root.render(<List items={[a, b, c, d]} />));
    const nodeA = container.querySelector('[data-k="a"]');
    const nodeD = container.querySelector('[data-k="d"]');

    await act(() => root.render(<List items={[a, b, d]} />));
    expect(container.innerHTML).toBe(
      '<main><div data-k="a">A</div><div data-k="b">B</div><div data-k="d">D</div></main>',
    );
    expect(container.querySelector('[data-k="a"]')).toBe(nodeA);
    expect(container.querySelector('[data-k="d"]')).toBe(nodeD);

    const bAlt = {id: 'b', label: 'B2', altTag: true};
    await act(() => root.render(<List items={[a, bAlt, d]} />));
    expect(container.innerHTML).toBe(
      '<main><div data-k="a">A</div><p data-k="b">B2</p><div data-k="d">D</div></main>',
    );
    expect(container.querySelector('[data-k="a"]')).toBe(nodeA);
    expect(container.querySelector('[data-k="d"]')).toBe(nodeD);

    await act(() => root.render(<List items={[a, bAlt, d, e]} />));
    expect(container.innerHTML).toBe(
      '<main><div data-k="a">A</div><p data-k="b">B2</p><div data-k="d">D</div><div data-k="e">E</div></main>',
    );
    const nodeE = container.querySelector('[data-k="e"]');

    await act(() => root.render(<List items={[f, a, bAlt, d, e]} />));
    expect(container.innerHTML).toBe(
      '<main><div data-k="f">F</div><div data-k="a">A</div><p data-k="b">B2</p><div data-k="d">D</div><div data-k="e">E</div></main>',
    );
    expect(container.querySelector('[data-k="a"]')).toBe(nodeA);
    expect(container.querySelector('[data-k="e"]')).toBe(nodeE);

    await act(() => root.render(<List items={[f, e, bAlt, d, a]} />));
    expect(container.innerHTML).toBe(
      '<main><div data-k="f">F</div><div data-k="e">E</div><p data-k="b">B2</p><div data-k="d">D</div><div data-k="a">A</div></main>',
    );
    expect(container.querySelector('[data-k="a"]')).toBe(nodeA);
    expect(container.querySelector('[data-k="e"]')).toBe(nodeE);

    await act(() => root.render(<List items={[e, f, bAlt, d, a]} />));
    expect(container.innerHTML).toBe(
      '<main><div data-k="e">E</div><div data-k="f">F</div><p data-k="b">B2</p><div data-k="d">D</div><div data-k="a">A</div></main>',
    );
    expect(container.querySelector('[data-k="e"]')).toBe(nodeE);
  });

  it('clears and reattaches event handlers across children-only plain host transitions', async () => {
    const clicks = [];
    function Box({handler, label}) {
      return handler ? (
        <div onClick={handler}>
          <span>{label}</span>
        </div>
      ) : (
        <div>
          <span>{label}</span>
        </div>
      );
    }
    const root = ReactDOMClient.createRoot(container);
    await act(() =>
      root.render(<Box handler={() => clicks.push('first')} label="1" />),
    );
    const span = container.querySelector('span');
    span.dispatchEvent(new MouseEvent('click', {bubbles: true}));
    expect(clicks).toEqual(['first']);

    await act(() => root.render(<Box handler={null} label="2" />));
    await act(() => root.render(<Box handler={null} label="3" />));
    span.dispatchEvent(new MouseEvent('click', {bubbles: true}));
    expect(clicks).toEqual(['first']);
    expect(span.textContent).toBe('3');

    await act(() =>
      root.render(<Box handler={() => clicks.push('second')} label="4" />),
    );
    span.dispatchEvent(new MouseEvent('click', {bubbles: true}));
    expect(clicks).toEqual(['first', 'second']);
    expect(span.textContent).toBe('4');
  });
});
