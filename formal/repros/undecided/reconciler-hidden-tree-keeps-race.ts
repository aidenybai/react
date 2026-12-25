/**
 * An error while React renders concurrently can come from data that changed in
 * the middle, so React renders again without a pause before it shows an error:
 * "If something threw an error and we have more work to do, try rendering one
 * more time" (ReactFiberWorkLoop), test "retries one more time before handling
 * error". For hidden trees the source has the same: "return OffscreenLane".
 *
 * That line never runs, as its condition masks the lane away first:
 * `everythingButOffscreen & OffscreenLane` in
 * `getLanesToRetrySynchronouslyOnError`. So the error boundary of a hidden
 * Activity keeps an error that a second render doesn't have, and shows it when
 * the user opens the tab. The same tree without `hidden` recovers.
 *
 * Undecided, because it takes a component that reads mutable data in render,
 * which breaks the rules of React. A store behind `useSyncExternalStore` is
 * fine: React checks it, and renders again, before it looks at the error.
 */
// The packages have no types here.
const {JSDOM} = await import('jsdom' as string);
const {window} = new JSDOM('<div id="root"></div>');
Object.assign(globalThis, {window, document: window.document});
const React = await import('react' as string);
const {createRoot} = await import('react-dom/client' as string);

const wait = (time: number) => new Promise<void>(resolve => setTimeout(resolve, time));
const element = React.createElement;

// Data outside of React. An item disappears while React renders the list.
let items: Record<string, string> = {};
const removeSecond = () => {
  items = {first: items.first!};
};

let onSlow = () => {};
const Item = ({id}: {id: string}) => element('li', null, items[id]!.toUpperCase());
const Slow = () => {
  onSlow();
  // Longer than the 5 ms after which React lets the browser run other tasks.
  const end = performance.now() + 20;
  while (performance.now() < end);
  return null;
};
const List = () => {
  return Object.keys(items).map(id => [
    element(Item, {key: id, id}),
    element(Slow, {key: `${id} slow`}),
  ]);
};
class Boundary extends React.Component {
  state = {hasError: false};
  static getDerivedStateFromError() {
    return {hasError: true};
  }
  render() {
    const {state, props} = this as any;
    return state.hasError ? element('p', null, 'The boundary shows the error') : props.children;
  }
}
const Tab = ({mode}: {mode: 'visible' | 'hidden'}) =>
  element(React.Activity, {mode}, element(Boundary, null, element(List)));

const run = async (mode: 'visible' | 'hidden'): Promise<string> => {
  items = {first: 'first', second: 'second'};
  let isRemoved = false;
  onSlow = () => {
    if (isRemoved) return;
    isRemoved = true;
    setImmediate(removeSecond);
  };
  const container = window.document.createElement('div');
  const root = createRoot(container, {onCaughtError: () => {}, onRecoverableError: () => {}});
  React.startTransition(() => root.render(element(Tab, {mode})));
  await wait(300);
  root.render(element(Tab, {mode: 'visible'}));
  await wait(300);
  return container.textContent;
};

const visible = await run('visible');
const hidden = await run('hidden');
const isBug = hidden !== visible;
console.log(
  `${
    isBug ? 'The bug is there' : 'The bug is gone'
  }: "${visible}" when visible from the start, "${hidden}" after hidden`,
);
process.exit(isBug ? 1 : 0);
