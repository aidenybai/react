// The external runtime of experimental builds, which loads when the whole document is there: it finds what the
// server sent for a boundary with a stylesheet and for one that failed, and a form can still be sent.
// @mutant react-dom-bindings/src/server/ReactDOMServerExternalRuntime.js :: const existingNodes = target.querySelectorAll('template'); => const existingNodes = target.querySelectorAll('none');
import './runtimeAtEnd.ts';
import '../../.source/fizz-experimental/packages/react-dom-bindings/src/server/ReactDOMServerExternalRuntime.js';
import * as page from './runtimeDocument.ts';

export const tick = () => {
  page.browser.runTimers();
};
export const settleSheet = (result: 'loaded' | 'failed') => {
  page.settleSheet(result);
};
export const submit = () => {
  page.submit();
};

export const sendsNoScripts = () => page.sendsNoScripts();
export const keepsTheForm = () => page.keepsTheForm();
export const showsWhatIsReady = () => page.showsWhatIsReady();
export const endsRight = () => page.endsRight();
