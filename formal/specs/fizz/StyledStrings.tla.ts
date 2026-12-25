// The page of `StyledBoundary` with the scripts as they ship: the strings for `$RR` and for what it calls,
// which the server sends with the first instruction that needs them.
// @mutant react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInstructionSetInlineCodeStrings.js :: a.onerror=u.bind(a,x)}); => a.onerror=u.bind(a,q)});
// @mutant react-dom-bindings/src/server/ReactFizzConfigDOM.js :: writeChunk(destination, clientRenderScriptFunctionOnly); => void clientRenderScriptFunctionOnly;
import './browserGlobals.ts';
import {clear, execute} from './scripts.ts';
import * as page from './styledPage.ts';

page.create(code => execute(code, false));
clear();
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
export const noScriptThrows = () => page.noScriptThrows();
export const sheetsAreInOrder = () => page.sheetsAreInOrder();
export const nothingIsStuck = () => page.nothingIsStuck();

/** @refines ./Styled.tla */
export const refinesStyled = () => page.describe();
