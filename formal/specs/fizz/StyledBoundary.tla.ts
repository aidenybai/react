// Two boundaries that wait for stylesheets in the browser, while the sheets load or fail, the document
// comes in, timers run, and React hydrates the page around a boundary or deletes one.
// Sheet `b` is in both. The instructions are the entries that the inline scripts are built from. This
// browser has no view transitions, so they reveal at once.
// @mutant react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInstructionSetShared.js :: loadingState = resourceEl['_p']; => loadingState = null;
import './browserGlobals.ts';
import '../../.source/fizz-text/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInlineShellTime.js';
import '../../.source/fizz-text/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInlineClientRenderBoundary.js';
import '../../.source/fizz-text/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInlineCompleteBoundary.js';
import '../../.source/fizz-text/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInlineCompleteBoundaryUpgradeToViewTransitions.js';
import '../../.source/fizz-text/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInlineCompleteBoundaryWithStyles.js';
import '../../.source/fizz-text/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInlineCompleteSegment.js';
import * as page from './styledPage.ts';

page.create();
page.open();

export const receive = () => {
  page.receive();
};
export const settle = (sheet: 'a' | 'b', result: 'loaded' | 'failed') => {
  page.settle(sheet, result);
};
export const tick = () => {
  page.tick();
};
export const hydrate = (name: 'x' | 'y') => {
  page.hydrate(name);
};
export const remove = (name: 'x' | 'y') => {
  page.remove(name);
};

export const noScriptThrows = () => page.noScriptThrows();
export const sheetsAreInOrder = () => page.sheetsAreInOrder();
export const nothingIsStuck = () => page.nothingIsStuck();

/** @refines ./Styled.tla */
export const refinesStyled = () => page.describe();
