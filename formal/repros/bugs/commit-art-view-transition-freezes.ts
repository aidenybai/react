/**
 * `<ViewTransition>` animates where the host can, and is only its children elsewhere, such as in a
 * browser without `document.startViewTransition` or in `react-test-renderer`. Inside a `<Surface>`
 * of `react-art`, the first transition under it stops the root: neither that update nor any later
 * one gets on the screen, and no effect runs again.
 *
 * `startViewTransition` in `ReactFiberConfigART.js` returns null without calling its callbacks,
 * which do the commit. The other hosts that can't animate call them right away. No issue or pull
 * request of react/react is about it (searched for `react-art` with `ViewTransition`).
 */
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('');
Object.assign(globalThis, {window, document: window.document});
// ART draws on a canvas, which jsdom doesn't have. Nothing here depends on what it draws.
const context = new Proxy({}, {get: () => () => {}, set: () => true});
Object.assign(window.HTMLCanvasElement.prototype, {getContext: () => context});

const {default: React} = await import('react');
const {createRoot} = await import('react-dom/client');
const {Group, Surface} = await import('react-art' as string);

const wait = () => new Promise(resolve => setTimeout(resolve, 50));
const getEffects = async (wrap: (group: unknown) => unknown) => {
  const effects: Array<number> = [];
  let setCount: (count: number) => void = () => {};
  const Drawing = () => {
    const [count, set] = React.useState(0);
    setCount = set;
    React.useEffect(() => {
      effects.push(count);
    }, [count]);
    return wrap(React.createElement(Group));
  };
  createRoot(document.createElement('div')).render(
    React.createElement(Surface, {width: 9, height: 9}, React.createElement(Drawing)),
  );
  await wait();
  React.startTransition(() => setCount(1));
  await wait();
  setCount(2);
  await wait();
  return effects.join();
};

const plain = await getEffects(group => group);
const animated = await getEffects(group => React.createElement(React.ViewTransition, null, group));
console.log(`Updates that got on the screen: ${plain} and with <ViewTransition> ${animated}`);
process.exit(animated === plain ? 0 : 1);
