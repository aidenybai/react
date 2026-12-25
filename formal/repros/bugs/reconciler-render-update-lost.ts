/**
 * useState: "If you pass a function as nextState, it will be treated as an
 * updater function. [...] React will put your updater function in a queue and
 * re-render your component. During the next render, React will calculate the
 * next state by applying all of the queued updaters to the previous state."
 * "Storing information from previous renders" allows such a call in a render.
 *
 * Here a component counts the changes of a prop that way, as the docs do. When
 * the user updates the same state in a transition while React renders the
 * change, the state on the screen loses the count again. React computes the
 * next state of the user's update at the event, from the state on the screen,
 * because the component has no other update. The render commits its own update
 * afterwards, and then the early result replaces it.
 *
 * No report has an ordinary update like this one. The closest are
 * https://github.com/react/react/issues/38408 and issue 37967, where the user's
 * update doesn't change the state, and https://github.com/react/react/pull/38529,
 * which is part of this build and fixed updates lost through a render that was
 * thrown away. The open https://github.com/react/react/pull/38412 uses the early
 * result only for the state that it was computed from. With that change in this
 * build of React DOM, the score is 11.
 */
// The packages have no types here.
const {JSDOM} = await import('jsdom' as string);
const {window} = new JSDOM('<div id="root"></div>');
Object.assign(globalThis, {window, document: window.document});
const React = await import('react' as string);
const {createRoot} = await import('react-dom/client' as string);

const wait = (time: number) => new Promise<void>(resolve => setTimeout(resolve, time));
const element = React.createElement;

let onSlow = () => {};
const Slow = ({page}: {page: number}) => {
  if (page > 0) onSlow();
  // Longer than the 5 ms after which React lets the browser run other tasks.
  const end = performance.now() + 20;
  while (performance.now() < end);
  return null;
};
let addTen = () => {};
const Score = ({page}: {page: number}) => {
  const [previousPage, setPreviousPage] = React.useState(page);
  const [score, setScore] = React.useState(0);
  addTen = () => React.startTransition(() => setScore((value: number) => value + 10));
  if (page !== previousPage) {
    setPreviousPage(page);
    setScore((value: number) => value + 1);
  }
  return element('p', null, score);
};
let setPage: (page: number) => void = () => {};
const App = () => {
  const [page, set] = React.useState(0);
  setPage = set;
  return [element(Slow, {key: 'slow', page}), element(Score, {key: 'score', page})];
};
const container = window.document.getElementById('root');
createRoot(container).render(element(App));
await wait(100);

const scores: Array<string> = [];
new window.MutationObserver(() => scores.push(container.textContent)).observe(container, {
  characterData: true,
  childList: true,
  subtree: true,
});
let isAdded = false;
onSlow = () => {
  if (isAdded) return;
  isAdded = true;
  setImmediate(addTen);
};
React.startTransition(() => setPage(1));
await wait(300);

const isBug = container.textContent !== '11';
console.log(
  `${isBug ? 'The bug is there' : 'The bug is gone'}: 0 + 1 + 10 gives ${
    container.textContent
  }, after ${scores.join(', ')}`,
);
process.exit(isBug ? 1 : 0);
