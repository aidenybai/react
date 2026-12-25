// Forms whose action is a function that are submitted before hydration: the page keeps them for
// React to replay, in order, and leaves all other forms to the browser.
// @mutant react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInstructionSetShared.js :: formDataSubmitter = null; => formDataSubmitter = submitter;
// @mutant react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInstructionSetInlineCodeStrings.js :: null!=f&&(c=f,e=null) => null!=f&&(c=f)
import {check} from '../../src/World.ts';
import {isFirst} from './Law.ts';
import * as Shared from '../../.source/fizz-text/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInstructionSetShared.js';
import {formReplaying} from '../../.source/fizz-text/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInstructionSetInlineCodeStrings.js';
import {Browser} from './Browser.ts';
import {h, Render, world} from './Fizz.ts';

const action = () => {};

/** The URL that Fizz writes for an action that is a function. */
const url = (() => {
  const render = Render.start(h('form', {action}));
  world.settle();
  render.flow();
  // The runtime comes with the first such form.
  check(render.output.includes(formReplaying), 'the runtime isn’t in the document');
  return new Browser(render.output).document.elements[0].attributes.action;
})();

type Target = 'function' | 'url' | 'none';
type Button = 'function' | 'url' | 'none' | 'no button';

const install = {
  source: () => Shared.listenToFormSubmissionsForReplaying(),
  string: () => new Function(formReplaying)(),
};

export const replaysFunctionsOnly = (
  form: Target,
  submitter: Button,
  isPrevented: boolean,
  kind: 'source' | 'string',
) => {
  if (!isFirst()) return;
  const outer = globalThis as any;
  const root: any = {};
  let listener: (event: any) => void = () => {};
  outer.addEventListener = (_: string, listen: (event: any) => void) => {
    listener = listen;
  };
  outer.FormData = class {
    readonly parts: Array<unknown>;
    constructor(...parts: Array<unknown>) {
      this.parts = parts;
    }
  };
  install[kind]();

  const href = (target: Target): string | null =>
    target === 'function' ? url : target === 'url' ? '/url' : null;
  // `form.action` is the URL of the page if there is no attribute.
  const target = {action: href(form) ?? '/page', ownerDocument: root};
  const button =
    submitter === 'no button' ? null : {getAttribute: (_: string) => href(submitter as Target)};
  const isOwnAction = submitter === 'function' || submitter === 'url';
  const isFunction = isOwnAction ? submitter === 'function' : form === 'function';

  for (let count = 1; count <= 2; count++) {
    const event = {
      target,
      submitter: button,
      defaultPrevented: isPrevented,
      preventDefault() {
        event.defaultPrevented = true;
      },
    };
    listener(event);
    const isKept = isFunction && !isPrevented;
    const queue: Array<any> = root.$$reactFormReplay ?? [];
    check(event.defaultPrevented === (isKept || isPrevented), 'the browser submits the form');
    check(queue.length === (isKept ? 3 * count : 0), 'the forms to replay');
    if (!isKept) continue;
    const [keptForm, keptButton, data] = queue.slice(-3);
    check(keptForm === target && keptButton === button, 'the form and the button');
    // A button with an action of its own isn't a field.
    const field = isOwnAction ? null : button;
    check(data.parts[0] === target && data.parts[1] === field, 'the data of the form');
  }
};
