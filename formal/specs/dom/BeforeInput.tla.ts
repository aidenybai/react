// The events of Chrome and Safari, which have `textInput`. A space comes with a `keypress` here, as
// from a keyboard. The path for Firefox isn't loaded, as React picks one when it loads.
// @mutant react-dom-bindings/src/events/plugins/BeforeInputEventPlugin.js :: if (chars === SPACEBAR_CHAR && hasSpaceKeypress) { => if (false) {
// @mutant react-dom-bindings/src/events/plugins/BeforeInputEventPlugin.js :: if (which !== SPACEBAR_CODE) { => if (false) {
// @mutant react-dom-bindings/src/events/plugins/BeforeInputEventPlugin.js :: return 'onCompositionEnd'; => return 'onCompositionStart';
import {act, createRoot, Dom, h, world} from '../../src/dom.ts';

type Text = ' ' | 'a';

const limit = 4;
let steps = 0;
let isComposing = false;
let starts = 0;
let ends = 0;
let updates = 0;
const inserted: Array<number> = [];
const told: Array<number> = [];
const toNumber = (text: string) => (text === ' ' ? 1 : 2);

const root = createRoot();
act(() =>
  root.render(
    h('input', {
      onBeforeInput: (event: any) => told.push(toNumber(event.data)),
      onCompositionStart: () => starts++,
      onCompositionUpdate: () => updates++,
      onCompositionEnd: () => ends++,
    }),
  ),
);
world.settle();
const input = root.container.firstChild;

const fire = (type: string, fields: object) =>
  input.dispatchEvent(
    Object.assign(new Dom.Event(type, {bubbles: true, cancelable: true}), {detail: 0}, fields),
  );
/** How the browser puts a text in, after the events for it. */
const insert = (text: Text) => {
  fire('textInput', {data: text});
  inserted.push(toNumber(text));
};

export const type = (text: Text) => {
  if (steps === limit || isComposing) return;
  steps++;
  const which = text.charCodeAt(0);
  world.event(() => {
    fire('keydown', {which, keyCode: which});
    fire('keypress', {which, charCode: which});
    insert(text);
    fire('keyup', {which, keyCode: which});
  });
};

/** A shortcut, an arrow, or a key while composing. */
export const pressOther = (which: 13 | 37 | 229) => {
  if (steps === limit) return;
  steps++;
  world.event(() => {
    fire('keydown', {which, keyCode: which});
    fire('keyup', {which, keyCode: which});
  });
};

export const startComposition = () => {
  if (steps === limit || isComposing) return;
  steps++;
  isComposing = true;
  world.event(() => {
    fire('compositionstart', {data: ''});
    fire('compositionupdate', {data: 'a'});
  });
};

export const endComposition = () => {
  if (steps === limit || !isComposing) return;
  steps++;
  isComposing = false;
  world.event(() => {
    insert('a');
    fire('compositionend', {data: 'a'});
  });
};

export const paste = () => {
  if (steps === limit || isComposing) return;
  steps++;
  world.event(() => {
    fire('paste', {});
    insert('a');
  });
};

export const isPaired = () => starts === updates && starts - ends === (isComposing ? 1 : 0);

/** @refines ./BeforeInput.tla */
export const refinesBeforeInput = () => ({
  inserted: [...inserted],
  told: [...told],
  isComposing,
  compositions: starts + ends,
  steps,
});
