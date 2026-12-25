// Laws of the small functions that turn names, URLs and keys into those of the DOM.
// @mutant react-dom-bindings/src/client/escapeSelectorAttributeValueInsideDoubleQuotes.js :: + ' ', => ,
// @mutant react-dom-bindings/src/shared/hyphenateStyleName.js :: .replace(msPattern, '-ms-'); => ;
// @mutant react-dom-bindings/src/shared/isAttributeNameSafe.js :: illegalAttributeNameCache[attributeName] = true; => validatedAttributeNameCache[attributeName] = true;
// @mutant react-dom-bindings/src/events/getEventCharCode.js :: if (charCode === 10) { => if (false) {
import {getProblem, law} from '../../src/dom-laws.ts';
import {check} from '../../src/World.ts';
import {Dom} from '../../src/dom.ts';
import escapeSelector from '../../.source/dom/packages/react-dom-bindings/src/client/escapeSelectorAttributeValueInsideDoubleQuotes.js';
import {
  getToStringValue,
  toString,
} from '../../.source/dom/packages/react-dom-bindings/src/client/ToStringValue.js';
import getEventCharCode from '../../.source/dom/packages/react-dom-bindings/src/events/getEventCharCode.js';
import {getEventPriority} from '../../.source/dom/packages/react-dom-bindings/src/events/ReactDOMEventListener.js';
import {isDiscreteEventThatRequiresHydration} from '../../.source/dom/packages/react-dom-bindings/src/events/ReactDOMEventReplaying.js';
import isTextInputElement from '../../.source/dom/packages/react-dom-bindings/src/events/isTextInputElement.js';
import {
  getCrossOriginString,
  getCrossOriginStringAs,
} from '../../.source/dom/packages/react-dom-bindings/src/shared/crossOriginStrings.js';
import getAttributeAlias from '../../.source/dom/packages/react-dom-bindings/src/shared/getAttributeAlias.js';
import hyphenateStyleName from '../../.source/dom/packages/react-dom-bindings/src/shared/hyphenateStyleName.js';
import isAttributeNameSafe from '../../.source/dom/packages/react-dom-bindings/src/shared/isAttributeNameSafe.js';
import isCustomElement from '../../.source/dom/packages/react-dom-bindings/src/shared/isCustomElement.js';
import isUnitlessNumber from '../../.source/dom/packages/react-dom-bindings/src/shared/isUnitlessNumber.js';
import sanitizeURL from '../../.source/dom/packages/react-dom-bindings/src/shared/sanitizeURL.js';

/** All laws hold for all arguments. */
export const holds = () => getProblem() === '';

type Piece = '' | 'a' | '"' | '\\' | '\n' | ' ' | ']' | '0';

/** What a CSS parser makes of the text between double quotes. */
const parseString = (text: string): string => {
  let value = '';
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    check(char !== '"' && char !== '\n', 'the string ends too early');
    if (char !== '\\') {
      value += char;
      continue;
    }
    let code = '';
    while (code.length < 6 && /[0-9a-f]/i.test(text[index + 1] ?? '')) code += text[++index];
    check(code !== '', 'an escape without a code');
    if (/\s/.test(text[index + 1] ?? '')) index++;
    value += String.fromCharCode(parseInt(code, 16));
  }
  return value;
};
export const selectorsFindTheirValue = (one: Piece, two: Piece) =>
  law(() => {
    for (const three of ['', 'a', '"', '\\', '\n', ' ', ']', '0']) {
      const value = one + two + three;
      check(parseString(escapeSelector(value)) === value, 'the selector looks for another value');
    }
  });

type Space = '' | ' ' | '\t' | '\n' | '\0' | '\u001f';
type Scheme =
  | 'javascript:'
  | 'JavaScript:'
  | 'javascript'
  | 'data:'
  | 'java script:'
  | '/javascript:';

/** https://url.spec.whatwg.org/#url-parsing: what the parser drops before it reads the scheme. */
const isScript = (url: string) =>
  /^javascript:/i.test(url.replace(/^[\0-\u0020]+/, '').replace(/[\t\n\r]/g, ''));
export const blocksScriptsOnly = (before: Space, inside: Space, scheme: Scheme) =>
  law(() => {
    for (const at of [0, 4, 10]) {
      const url = `${before}${before}${scheme.slice(0, at)}${inside}${scheme.slice(at)}x()`;
      const safe = sanitizeURL(url);
      check(isScript(url) === (safe !== url), 'blocks another set of URLs');
      if (safe !== url)
        check(/^javascript:throw new Error\(/.test(safe), 'the new URL does something');
    }
  });

type StyleName =
  | 'color'
  | 'backgroundColor'
  | 'WebkitTransform'
  | 'msTransform'
  | 'MozAppearance'
  | 'gridRowStart';
export const styleNamesComeBack = (name: StyleName) =>
  law(() => {
    const css = hyphenateStyleName(name);
    check(/^-?[a-z]+(-[a-z]+)*$/.test(css), 'not a name of CSS');
    check(/^(Webkit|Moz|ms)[A-Z]/.test(name) === css.startsWith('-'), 'the prefix of a browser');
    const property = css
      .replace(/^-ms-/, 'ms-')
      .replace(/-([a-z])/g, (_: string, char: string) => char.toUpperCase());
    check(property === name, 'another property has this name');
  });
/** An alias differs from the name in its case and `-` only, but for two of HTML. */
export const aliasesKeepTheLetters = (
  name: 'strokeWidth' | 'unitsPerEm' | 'fillRule' | 'crossOrigin' | 'vAlphabetic' | 'x-height',
) =>
  law(() => {
    check(
      getAttributeAlias(name).replace(/-/g, '') === name.replace('-', '').toLowerCase(),
      'the alias is another attribute',
    );
  });
export const otherNamesStay = (
  name: 'title' | 'data-aB' | 'constructor' | '__proto__' | 'toString',
) =>
  law(() => {
    check(getAttributeAlias(name) === name, 'the name changed');
    check(!isUnitlessNumber(name), 'a name of the prototype is a style');
  });
export const htmlAliases = () =>
  law(() => {
    check(getAttributeAlias('htmlFor') === 'for', 'htmlFor');
    check(getAttributeAlias('httpEquiv') === 'http-equiv', 'httpEquiv');
  });

type NamePiece = 'a' | 'A' | '-' | ':' | '1' | ' ' | '"' | '>' | '=' | '/' | 'é' | '';
/** The answer for a name doesn't depend on the names before it. */
export const namesAreSafe = (one: NamePiece, two: NamePiece) =>
  law(() => {
    const name = one + two;
    const isSafe = /^[:A-Za-zé_][:A-Za-zé_.0-9-]*$/.test(name);
    check(isAttributeNameSafe(name) === isSafe, 'the first answer');
    check(isAttributeNameSafe(name) === isSafe, 'the answer of the cache');
    check(isAttributeNameSafe('constructor'), 'a name of the prototype');
  });

type TagName =
  | 'my-element'
  | 'x-'
  | 'div'
  | 'font-face'
  | 'annotation-xml'
  | 'missing-glyph'
  | 'a-b-c';
export const customElementsHaveADash = (tag: TagName) =>
  law(() => {
    const isReserved = tag === 'font-face' || tag === 'annotation-xml' || tag === 'missing-glyph';
    check(isCustomElement(tag, {}) === (tag.includes('-') && !isReserved), 'custom or not');
  });

/** An invalid value means `anonymous`, whose shortest form is empty. */
export const crossOrigins = (
  value: 'use-credentials' | 'anonymous' | '' | 'x',
  as: 'font' | 'image',
) =>
  law(() => {
    const expected = value === 'use-credentials' ? value : '';
    check(getCrossOriginString(value) === expected, 'the string');
    check(
      getCrossOriginStringAs(as, value) === (as === 'font' ? '' : expected),
      'the string of a font',
    );
    check(getCrossOriginString(undefined) === undefined, 'none');
  });

/** `event.which` is a character, or 13 for Enter, or 0 for no character. */
export const charCodes = (charCode: 0 | 8 | 10 | 13 | 27 | 31 | 32 | 97, keyCode: 0 | 13 | 65) =>
  law(() => {
    const code = getEventCharCode({charCode, keyCode});
    const isEnter = charCode === 10 || charCode === 13 || (charCode === 0 && keyCode === 13);
    check(code === (isEnter ? 13 : charCode >= 32 ? charCode : 0), 'another character');
    check(
      getEventCharCode({keyCode}) === getEventCharCode({charCode: keyCode, keyCode}),
      'no charCode',
    );
  });

type InputType =
  | 'text'
  | 'email'
  | 'number'
  | 'checkbox'
  | 'radio'
  | 'submit'
  | 'reset'
  | 'hidden'
  | '';
export const textInputs = (type: InputType) =>
  law(() => {
    const input = Dom.document.createElement('input');
    input.setAttribute('type', type);
    const isText = type === 'text' || type === 'email' || type === 'number' || type === '';
    check(isTextInputElement(input) === isText, 'the input');
    check(isTextInputElement(Dom.document.createElement('textarea')), 'the textarea');
    check(!isTextInputElement(Dom.document.createElement('select')), 'the select');
    check(!isTextInputElement(null), 'no element');
  });

const values = ['a', '', 0, 1.5, true, false];
export const formValues = (index: 0 | 1 | 2 | 3 | 4 | 5) =>
  law(() => {
    const value = values[index];
    check(toString(getToStringValue(value)) === String(value), 'the text of a value');
    check(getToStringValue(() => value) === '', 'a function');
    check(getToStringValue(Symbol('a')) === '', 'a symbol');
  });

type EventName =
  | 'click'
  | 'keydown'
  | 'input'
  | 'mousedown'
  | 'drop'
  | 'compositionend'
  | 'touchstart';
/** An event that hydrates at once must also render at once, or its handler sees an old page. */
export const discreteEventsRenderAtOnce = (name: EventName) =>
  law(() => {
    check(isDiscreteEventThatRequiresHydration(name), 'hydrates');
    check(getEventPriority(name) === getEventPriority('click'), 'the priority');
    check(getEventPriority('mousemove') !== getEventPriority(name), 'moves wait longer');
    check(getEventPriority('load') !== getEventPriority('mousemove'), 'loads wait longest');
  });
