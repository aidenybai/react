/**
 * An action whose component is gone before it fails loses its error: no error
 * boundary shows it, and neither `onUncaughtError`, `reportError` nor
 * `unhandledrejection` gets it. A dialog that closes on submit is an example.
 * `React.startTransition` reports the same error to `reportError`.
 *
 * Undecided: the docs say that the nearest error boundary shows the errors of
 * `useTransition`, `useActionState` and `<form action>`, and that the error of
 * a plain `startTransition` is reported because no component belongs to it.
 * They don't say what happens to an action whose component was removed.
 */
// The packages have no types here.
const {JSDOM} = await import('jsdom' as string);
const {window} = new JSDOM('<div id="root"></div>');
Object.assign(globalThis, {window, document: window.document, FormData: window.FormData});
// React takes `reportError` when it loads.
const errors: Array<string> = [];
const report = (error: Error) => errors.push(error.message);
process.on('unhandledRejection', report);
Object.assign(globalThis, {reportError: report});
const React = await import('react' as string);
const {createRoot} = await import('react-dom/client' as string);

const wait = (time: number) => new Promise<void>(resolve => setTimeout(resolve, time));
const element = React.createElement;

const refuse = (name: string) => async () => {
  await wait(20);
  throw new Error(name);
};
let submit = () => {};
const dialogs: Record<string, () => unknown> = {
  startTransition: () => {
    submit = () => React.startTransition(refuse('startTransition'));
    return 'dialog';
  },
  useTransition: () => {
    const [, startTransition] = React.useTransition();
    submit = () => startTransition(refuse('useTransition'));
    return 'dialog';
  },
  useActionState: () => {
    const [, dispatchAction] = React.useActionState(refuse('useActionState'), null);
    submit = () => React.startTransition(() => dispatchAction());
    return 'dialog';
  },
  form: () => {
    const ref = React.useRef(null);
    submit = () =>
      ref.current.dispatchEvent(new window.Event('submit', {bubbles: true, cancelable: true}));
    return element('form', {ref, action: refuse('form')});
  },
};
const container = window.document.getElementById('root');
const root = createRoot(container, {onCaughtError: report, onUncaughtError: report});
for (const Dialog of Object.values(dialogs)) {
  root.render(element(Dialog));
  await wait(30);
  submit();
  root.render(null);
  await wait(60);
}

const lost = Object.keys(dialogs).filter(name => !errors.includes(name));
console.log(`Reported: ${errors.join(', ') || 'nothing'}. Lost: ${lost.join(', ') || 'nothing'}.`);
process.exit(lost.length > 0 ? 1 : 0);
