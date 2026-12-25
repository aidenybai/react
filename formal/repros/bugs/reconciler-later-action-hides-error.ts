/**
 * useTransition: "If a function passed to `startTransition` throws an error or
 * returns a rejected Promise, you can display an error to your user with an
 * error boundary. [...] Once the function passed to `startTransition` errors,
 * the fallback for the error boundary will be displayed."
 *
 * With two actions of one `useTransition` at the same time, the error of the
 * first is lost: no boundary shows it, and neither `onCaughtError`,
 * `reportError` nor `unhandledrejection` gets it. The hook keeps "pending" and
 * the error in one state, so the `false` of the second action replaces it.
 * The errors of two `useTransition`s both show, as the test "if there are
 * multiple entangled actions, and one of them errors, it only affects that
 * action" asks.
 * A `<form>` whose `action` runs twice at the same time uses the same code, and
 * loses the first error too.
 */
// The packages have no types here.
const {JSDOM} = await import('jsdom' as string);
const {window} = new JSDOM('<div id="root"></div>');
Object.assign(globalThis, {window, document: window.document});
// React takes `reportError` when it loads.
const errors: Array<unknown> = [];
const report = (error: unknown) => errors.push(error);
process.on('unhandledRejection', report);
Object.assign(globalThis, {reportError: report});
const React = await import('react' as string);
const {createRoot} = await import('react-dom/client' as string);

let save: (action: () => Promise<void>) => void = () => {};
const Form = () => {
  const [isPending, startTransition] = React.useTransition();
  save = startTransition;
  return isPending ? 'Saving' : 'All is saved';
};
class Boundary extends React.Component {
  state = {hasError: false};
  static getDerivedStateFromError() {
    return {hasError: true};
  }
  render() {
    const {state, props} = this as any;
    return state.hasError ? 'The boundary shows the error' : props.children;
  }
}
const container = window.document.getElementById('root');
const root = createRoot(container, {onCaughtError: report, onUncaughtError: report});
const wait = (time: number) => new Promise<void>(resolve => setTimeout(resolve, time));
root.render(React.createElement(Boundary, null, React.createElement(Form)));
await wait(50);

save(async () => {
  await wait(20);
  throw new Error('The server refused');
});
await wait(5);
save(() => wait(50));
await wait(300);

const isBug = errors.length === 0;
console.log(`${isBug ? 'The bug is there' : 'The bug is gone'}: ${container.textContent}`);
process.exit(isBug ? 1 : 0);
