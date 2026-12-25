/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The part of the DOM that React DOM uses, as plain objects with little state.
 * `src/dom-check.ts` runs random programs on it and on jsdom, and compares.
 *
 * Left out: layout, CSS rules (a style keeps what it is given), the fixes of
 * the HTML parser, shadow roots, and navigation, which it only counts.
 */

const HTML = 'http://www.w3.org/1999/xhtml';
const SVG = 'http://www.w3.org/2000/svg';
const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));

/** What `reportError` gets from a listener that throws. The loader sets it. */
export const hooks = {
  report: error => {
    throw error;
  },
};

export class EventTarget {
  constructor() {
    /** By type, in the order in which they were added. */
    this.listeners = {};
  }
  addEventListener(type, listener, options) {
    const capture = typeof options === 'boolean' ? options : options?.capture === true;
    if (options?.signal?.aborted) return;
    const list = this.listeners[type] ?? [];
    if (list.some(entry => entry.listener === listener && entry.capture === capture)) return;
    // A new array, so that a dispatch keeps the listeners that it found.
    this.listeners[type] = [...list, {listener, capture, once: options?.once === true}];
    options?.signal?.addEventListener('abort', () =>
      this.removeEventListener(type, listener, capture),
    );
  }
  removeEventListener(type, listener, options) {
    const capture = typeof options === 'boolean' ? options : options?.capture === true;
    const list = this.listeners[type];
    if (list === undefined) return;
    const rest = list.filter(entry => entry.listener !== listener || entry.capture !== capture);
    if (rest.length > 0) this.listeners[type] = rest;
    else delete this.listeners[type];
  }
  getParentTarget() {
    return null;
  }
  dispatchEvent(event) {
    event.target = this;
    const path = [];
    for (let node = this; node !== null; node = node.getParentTarget(event)) path.push(node);
    const undo = event.type === 'click' ? preActivate(this) : null;
    const run = (node, isCapture) => {
      if (event.isStopped) return;
      event.currentTarget = node;
      event.eventPhase = node === this ? 2 : isCapture ? 1 : 3;
      for (const entry of node.listeners[event.type] ?? []) {
        if (entry.capture !== isCapture || event.isStoppedNow) continue;
        if (!(node.listeners[event.type] ?? []).includes(entry)) continue;
        if (entry.once) node.removeEventListener(event.type, entry.listener, entry.capture);
        const previous = window.event;
        window.event = event;
        try {
          if (typeof entry.listener === 'function') entry.listener.call(node, event);
          else entry.listener.handleEvent(event);
        } catch (error) {
          hooks.report(error);
        }
        window.event = previous;
      }
    };
    for (let index = path.length - 1; index >= 0; index--) run(path[index], true);
    for (let index = 0; index < (event.bubbles ? path.length : 1); index++) run(path[index], false);
    event.currentTarget = null;
    event.eventPhase = 0;
    event.isStopped = false;
    event.isStoppedNow = false;
    if (event.type === 'click') activate(path, event, undo);
    return !event.defaultPrevented;
  }
}

export class Event {
  constructor(type, init = {}) {
    this.type = type;
    this.bubbles = init.bubbles === true;
    this.cancelable = init.cancelable === true;
    this.defaultPrevented = false;
    this.isStopped = false;
    this.isStoppedNow = false;
    this.target = null;
    this.currentTarget = null;
    this.eventPhase = 0;
    this.timeStamp = 0;
    for (const name of Object.keys(init)) if (!(name in this)) this[name] = init[name];
  }
  stopPropagation() {
    this.isStopped = true;
  }
  stopImmediatePropagation() {
    this.isStopped = true;
    this.isStoppedNow = true;
  }
  preventDefault() {
    if (this.cancelable) this.defaultPrevented = true;
  }
}
export class UIEvent extends Event {}
export class MouseEvent extends UIEvent {
  constructor(type, init = {}) {
    super(type, {relatedTarget: null, button: 0, ...init});
  }
}
export class PointerEvent extends MouseEvent {
  constructor(type, init = {}) {
    super(type, {pointerId: 0, ...init});
  }
}
export class FocusEvent extends UIEvent {
  constructor(type, init = {}) {
    super(type, {relatedTarget: null, ...init});
  }
}
export class InputEvent extends UIEvent {}
export class KeyboardEvent extends UIEvent {}
export class CompositionEvent extends UIEvent {}

export class Node extends EventTarget {
  constructor(nodeType, nodeName, ownerDocument) {
    super();
    this.nodeType = nodeType;
    this.nodeName = nodeName;
    this.ownerDocument = ownerDocument;
    this.parentNode = null;
    this.childNodes = [];
  }
  getParentTarget(event) {
    return this.parentNode;
  }
  get firstChild() {
    return this.childNodes[0] ?? null;
  }
  get lastChild() {
    return this.childNodes[this.childNodes.length - 1] ?? null;
  }
  get nextSibling() {
    if (this.parentNode === null) return null;
    const siblings = this.parentNode.childNodes;
    return siblings[siblings.indexOf(this) + 1] ?? null;
  }
  get previousSibling() {
    if (this.parentNode === null) return null;
    const siblings = this.parentNode.childNodes;
    return siblings[siblings.indexOf(this) - 1] ?? null;
  }
  get parentElement() {
    return this.parentNode !== null && this.parentNode.nodeType === 1 ? this.parentNode : null;
  }
  get isConnected() {
    return this.getRootNode() === document;
  }
  getRootNode() {
    let node = this;
    while (node.parentNode !== null) node = node.parentNode;
    return node;
  }
  contains(other) {
    for (let node = other; node !== null && node !== undefined; node = node.parentNode)
      if (node === this) return true;
    return false;
  }
  compareDocumentPosition(other) {
    if (this === other) return 0;
    if (this.getRootNode() !== other.getRootNode()) return 1 | 32 | 2;
    if (this.contains(other)) return 16 | 4;
    if (other.contains(this)) return 8 | 2;
    const order = descendants(this.getRootNode());
    return order.indexOf(this) < order.indexOf(other) ? 4 : 2;
  }
  appendChild(child) {
    return this.insertBefore(child, null);
  }
  insertBefore(child, before) {
    if (before !== null && before !== undefined && before.parentNode !== this)
      throw new Error('NotFoundError: the reference is not a child of this node');
    if (child.contains(this)) throw new Error('HierarchyRequestError');
    if (child.parentNode !== null) {
      // To its own place it stays, but the browser still removes and inserts it.
      if (before === child) before = child.nextSibling;
      child.parentNode.removeChild(child);
    }
    const index =
      before === null || before === undefined
        ? this.childNodes.length
        : this.childNodes.indexOf(before);
    this.childNodes.splice(index, 0, child);
    child.parentNode = this;
    changed(this, child, true);
    return child;
  }
  removeChild(child) {
    if (child.parentNode !== this) throw new Error('NotFoundError: not a child of this node');
    if (document.focused !== null && child.contains(document.focused)) document.focused = null;
    this.childNodes.splice(this.childNodes.indexOf(child), 1);
    child.parentNode = null;
    changed(this, child, false);
    return child;
  }
  get textContent() {
    if (this.nodeType === 3 || this.nodeType === 8) return this.data;
    return this.childNodes.map(child => (child.nodeType === 8 ? '' : child.textContent)).join('');
  }
  set textContent(text) {
    if (this.nodeType === 3 || this.nodeType === 8) {
      this.data = text === null ? '' : String(text);
      return;
    }
    while (this.childNodes.length > 0) this.removeChild(this.childNodes[0]);
    if (text !== '' && text !== null && text !== undefined)
      this.appendChild(this.ownerDocument.createTextNode(text));
  }
  querySelectorAll(selector) {
    const parts = selector.split(',').map(readSelector);
    return descendants(this).filter(
      node => node !== this && node.nodeType === 1 && parts.some(part => matches(node, part)),
    );
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  getElementsByTagName(name) {
    return descendants(this).filter(node => node !== this && node.localName === name);
  }
}
Object.assign(Node, {
  DOCUMENT_POSITION_DISCONNECTED: 1,
  DOCUMENT_POSITION_PRECEDING: 2,
  DOCUMENT_POSITION_FOLLOWING: 4,
  DOCUMENT_POSITION_CONTAINS: 8,
  DOCUMENT_POSITION_CONTAINED_BY: 16,
  DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC: 32,
});

const descendants = node => {
  const found = [node];
  for (const child of node.childNodes) found.push(...descendants(child));
  return found;
};

/** `tag[name="value"][name~="value"][name]`, with an optional `parent > ` in front. */
const readSelector = text => {
  const parts = text.trim().split(/ > (?=[a-z*]+$)/);
  const match = /^([a-z]*)/.exec(parts[parts.length - 1]);
  const tests = [];
  for (const test of parts[parts.length - 1]
    .slice(match[1].length)
    .matchAll(/\[([a-z-]+)(?:(~?=)"((?:[^"\\]|\\.)*)")?\]/g)) {
    tests.push({
      name: test[1],
      operator: test[2],
      value: test[3]?.replace(/\\([0-9a-f]{1,6}) ?|\\(.)/g, (_, code, char) =>
        code !== undefined ? String.fromCharCode(parseInt(code, 16)) : char,
      ),
    });
  }
  if (!/^[a-z]*(\[[a-z-]+(~?="(?:[^"\\]|\\.)*")?\])*$/.test(parts[parts.length - 1]))
    throw new Error(`The selector ${text} is not in the model`);
  return {parent: parts.length > 1 ? parts[0] : null, tag: match[1], tests};
};
const matches = (node, {parent, tag, tests}) =>
  (tag === '' || node.localName === tag) &&
  (parent === null || node.parentNode?.localName === parent) &&
  tests.every(({name, operator, value}) => {
    const actual = node.getAttribute(name);
    if (actual === null) return false;
    // HTML compares the values of some attributes without case, such as `type` and `rel`.
    const isLoose = name === 'type' || name === 'rel' || name === 'media';
    const same = (a, b) => (isLoose ? a.toLowerCase() === b.toLowerCase() : a === b);
    if (operator === undefined) return true;
    return operator === '='
      ? same(actual, value)
      : value !== '' && actual.split(/\s+/).some(word => same(word, value));
  });

export class CharacterData extends Node {
  constructor(nodeType, nodeName, ownerDocument, data) {
    super(nodeType, nodeName, ownerDocument);
    this.data = String(data);
  }
  get nodeValue() {
    return this.data;
  }
  set nodeValue(value) {
    this.data = value === null ? '' : String(value);
  }
}
export class Text extends CharacterData {}
export class Comment extends CharacterData {}

/** Keeps what it is given: it knows no properties, values or shorthands. */
export class Style {
  setProperty(name, value) {
    if (value === '' || value === null) delete this[camel(name)];
    else this[camel(name)] = String(value);
  }
  removeProperty(name) {
    delete this[camel(name)];
  }
  getPropertyValue(name) {
    return this[camel(name)] ?? '';
  }
  get length() {
    return getStyleNames(this).length;
  }
}
const getStyleNames = style =>
  Object.keys(style).filter(name => style[name] !== '' && style[name] !== null);
const hyphenate = name =>
  name.startsWith('--') ? name : name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
/** The `style` attribute after a script has changed a declaration. */
const getStyleText = style =>
  getStyleNames(style)
    .map(name => `${hyphenate(name)}: ${style[name]};`)
    .join(' ');
const camel = name =>
  name.startsWith('--') ? name : name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());

/** The declarations of an element, sorted, as `a:b;c:d`. */
export const showStyle = style =>
  getStyleNames(style)
    .sort()
    .map(name => `${name}:${style[name]}`)
    .join(';');

/** The attributes of an element as they are now, of which the first eight can be read by index. */
class NamedNodeMap {
  constructor(element) {
    this.element = element;
  }
  get names() {
    const names = Object.keys(this.element.attributeValues);
    return showStyle(this.element.style) === '' ? names : [...names, 'style'];
  }
  get length() {
    return this.names.length;
  }
  item(index) {
    const name = this.names[index];
    return name === undefined ? undefined : {name, value: this.element.getAttribute(name)};
  }
}
for (let index = 0; index < 8; index++) {
  Object.defineProperty(NamedNodeMap.prototype, index, {
    get() {
      return this.item(index);
    },
  });
  Object.defineProperty(Style.prototype, index, {
    get() {
      const name = getStyleNames(this)[index];
      return name === undefined ? undefined : hyphenate(name);
    },
  });
}

export class Element extends Node {
  constructor(localName, namespaceURI, ownerDocument) {
    super(1, namespaceURI === HTML ? localName.toUpperCase() : localName, ownerDocument);
    this.localName = localName;
    this.namespaceURI = namespaceURI;
    this.attributeValues = {};
    this.onclick = null;
    this.style = new Style();
    /** The `style` attribute as it was parsed, and what `showStyle` made of it. */
    this.parsedStyle = null;
  }
  get tagName() {
    return this.nodeName;
  }
  getName(name) {
    return this.namespaceURI === HTML ? name.toLowerCase() : name;
  }
  getAttribute(name) {
    if (name === 'style') {
      if (this.parsedStyle?.shown === showStyle(this.style)) return this.parsedStyle.text;
      return getStyleText(this.style) || null;
    }
    return this.attributeValues[this.getName(name)] ?? null;
  }
  hasAttribute(name) {
    return this.getAttribute(name) !== null;
  }
  setAttribute(name, value) {
    this.attributeValues[this.getName(name)] = String(value);
    this.attributeChanged(this.getName(name));
  }
  setAttributeNS(_namespace, name, value) {
    this.attributeValues[name] = String(value);
  }
  removeAttribute(name) {
    if (name === 'style')
      for (const property of Object.keys(this.style)) delete this.style[property];
    if (!this.hasAttribute(name)) return;
    delete this.attributeValues[this.getName(name)];
    this.attributeChanged(this.getName(name));
  }
  removeAttributeNode({name}) {
    this.removeAttribute(name);
  }
  get attributes() {
    return new NamedNodeMap(this);
  }
  attributeChanged(_name) {}
  get dataset() {
    return {precedence: this.getAttribute('data-precedence') ?? undefined};
  }
  get rel() {
    return this.getAttribute('rel') ?? '';
  }
  get isFocusable() {
    if (isDisabled(this) || (this.localName === 'input' && this.type === 'hidden')) return false;
    return (
      ['input', 'select', 'textarea', 'button'].includes(this.localName) ||
      /^\s*[-+]?\d/.test(this.getAttribute('tabindex') ?? '') ||
      (this.localName === 'a' && this.hasAttribute('href'))
    );
  }
  focus() {
    if (document.focused === this || !this.isConnected || !this.isFocusable) return;
    const previous = document.focused;
    document.focused = null;
    if (previous !== null) {
      fireFocus(previous, 'blur', 'focusout', this);
      if (document.focused !== null) return;
    }
    document.focused = this;
    fireFocus(this, 'focus', 'focusin', previous);
  }
  blur() {
    if (document.focused !== this) return;
    document.focused = null;
    fireFocus(this, 'blur', 'focusout', null);
  }
  closest(name) {
    for (let node = this; node !== null; node = node.parentNode)
      if (node.localName === name) return node;
    return null;
  }
  click() {
    if (isDisabled(this)) return;
    this.dispatchEvent(new PointerEvent('click', {bubbles: true, cancelable: true}));
  }
  get innerHTML() {
    return this.childNodes.map(child => show(child)).join('');
  }
  set innerHTML(html) {
    while (this.childNodes.length > 0) this.removeChild(this.childNodes[0]);
    parse(this, html === null ? '' : String(html));
  }
  scrollIntoView() {}
  getClientRects() {
    return [];
  }
}
const fireFocus = (node, type, bubbling, relatedTarget) => {
  node.dispatchEvent(new FocusEvent(type, {relatedTarget}));
  node.dispatchEvent(new FocusEvent(bubbling, {bubbles: true, relatedTarget}));
};
const isDisabled = node =>
  ['button', 'input', 'select', 'textarea'].includes(node.localName) &&
  node.hasAttribute('disabled');

/** A control: `form` is the owner, `reset` puts back the default. */
class Control extends Element {
  get form() {
    return this.closest('form');
  }
  get name() {
    return this.getAttribute('name') ?? '';
  }
  set name(value) {
    this.setAttribute('name', value);
  }
  get disabled() {
    return this.hasAttribute('disabled');
  }
  set disabled(value) {
    reflect(this, 'disabled', value);
  }
  reset() {}
}
const reflect = (node, name, value) => {
  if (value) node.setAttribute(name, '');
  else node.removeAttribute(name);
};

const TYPES = ['checkbox', 'radio', 'submit', 'reset', 'button', 'hidden', 'number', 'text'];
/** Which of the modes of the standard `value` has: https://html.spec.whatwg.org/#dom-input-value */
const getMode = type =>
  ['submit', 'reset', 'button', 'hidden'].includes(type)
    ? 'default'
    : type === 'checkbox' || type === 'radio'
    ? 'default/on'
    : 'value';

export class HTMLInputElement extends Control {
  constructor(localName, namespaceURI, ownerDocument) {
    super(localName, namespaceURI, ownerDocument);
    /** `null` until a user or a script sets it: the flag of the standard and the value in one. */
    this.dirtyValue = null;
    this.isChecked = false;
    this.isCheckedDirty = false;
    this.selectionStart = 0;
    this.selectionEnd = 0;
  }
  get type() {
    const type = (this.getAttribute('type') ?? '').toLowerCase();
    return TYPES.includes(type) ? type : 'text';
  }
  set type(value) {
    this.setAttribute('type', value);
  }
  setAttribute(name, value) {
    const before = getMode(this.type);
    const old = this.value;
    super.setAttribute(name, value);
    if (name === 'type') this.typeChanged(before, old);
  }
  removeAttribute(name) {
    const before = getMode(this.type);
    const old = this.value;
    super.removeAttribute(name);
    if (name === 'type') this.typeChanged(before, old);
  }
  typeChanged(before, old) {
    const after = getMode(this.type);
    if (before === 'value' && after !== 'value') {
      if (old !== '') super.setAttribute('value', old);
      this.dirtyValue = null;
    } else if (before !== 'value' && after === 'value') {
      this.dirtyValue = null;
    }
    if (after === 'value' && this.dirtyValue !== null)
      this.dirtyValue = sanitize(this.type, this.dirtyValue);
    if (this.isChecked) uncheckOthers(this);
  }
  attributeChanged(name) {
    if (name === 'checked' && !this.isCheckedDirty) {
      this.isChecked = this.hasAttribute('checked');
      if (this.isChecked) uncheckOthers(this);
    }
    if (name === 'name' && this.isChecked) uncheckOthers(this);
  }
  get value() {
    const mode = getMode(this.type);
    const attribute = this.getAttribute('value');
    if (mode === 'default') return attribute ?? '';
    if (mode === 'default/on') return attribute ?? 'on';
    return this.dirtyValue ?? sanitize(this.type, attribute ?? '');
  }
  set value(value) {
    const text = value === null ? '' : String(value);
    if (getMode(this.type) !== 'value') {
      super.setAttribute('value', text);
      return;
    }
    const before = this.value;
    this.dirtyValue = sanitize(this.type, text);
    if (this.dirtyValue !== before)
      this.selectionStart = this.selectionEnd = this.dirtyValue.length;
  }
  get defaultValue() {
    return this.getAttribute('value') ?? '';
  }
  set defaultValue(value) {
    super.setAttribute('value', value);
  }
  get checked() {
    return this.isChecked;
  }
  set checked(value) {
    this.isChecked = Boolean(value);
    this.isCheckedDirty = true;
    if (this.isChecked) uncheckOthers(this);
  }
  get defaultChecked() {
    return this.hasAttribute('checked');
  }
  set defaultChecked(value) {
    reflect(this, 'checked', value);
  }
  reset() {
    this.dirtyValue = null;
    this.isCheckedDirty = false;
    this.isChecked = this.hasAttribute('checked');
    if (this.isChecked) uncheckOthers(this);
  }
  setSelectionRange(start, end) {
    this.selectionStart = Math.min(start, this.value.length);
    this.selectionEnd = Math.min(end, this.value.length);
  }
}
const sanitize = (type, value) => {
  if (type === 'number') return /^-?(\d+(\.\d+)?|\.\d+)([eE][-+]?\d+)?$/.test(value) ? value : '';
  return value.replace(/[\r\n]/g, '');
};
/** The other radio buttons of the group: the same name, form owner and tree. */
const getGroup = input =>
  input.type !== 'radio' || input.name === ''
    ? []
    : descendants(input.getRootNode()).filter(
        node =>
          node !== input &&
          node.localName === 'input' &&
          node.type === 'radio' &&
          node.name === input.name &&
          node.form === input.form,
      );
const uncheckOthers = input => {
  for (const other of getGroup(input)) {
    // The browser keeps the dirty flag of the others.
    other.isChecked = false;
  }
};

export class HTMLTextAreaElement extends Control {
  constructor(localName, namespaceURI, ownerDocument) {
    super(localName, namespaceURI, ownerDocument);
    this.dirtyValue = null;
    this.selectionStart = 0;
    this.selectionEnd = 0;
  }
  get type() {
    return 'textarea';
  }
  get value() {
    return (this.dirtyValue ?? this.textContent).replace(/\r\n?/g, '\n');
  }
  set value(value) {
    const before = this.value;
    this.dirtyValue = value === null ? '' : String(value);
    if (this.value !== before) this.selectionStart = this.selectionEnd = this.value.length;
  }
  get defaultValue() {
    return this.textContent;
  }
  set defaultValue(value) {
    this.textContent = String(value);
  }
  reset() {
    this.dirtyValue = null;
  }
  setSelectionRange(start, end) {
    this.selectionStart = Math.min(start, this.value.length);
    this.selectionEnd = Math.min(end, this.value.length);
  }
}

export class HTMLOptionElement extends Element {
  constructor(localName, namespaceURI, ownerDocument) {
    super(localName, namespaceURI, ownerDocument);
    this.isSelected = false;
    this.isSelectedDirty = false;
  }
  get select() {
    return this.closest('select');
  }
  get text() {
    return this.textContent.replace(/[\t\n\f\r ]+/g, ' ').trim();
  }
  get value() {
    return this.getAttribute('value') ?? this.text;
  }
  set value(value) {
    this.setAttribute('value', value);
  }
  get disabled() {
    return this.hasAttribute('disabled');
  }
  get selected() {
    return this.isSelected;
  }
  set selected(value) {
    this.isSelected = Boolean(value);
    this.isSelectedDirty = true;
    this.select?.settle(this.isSelected ? this : null);
  }
  get defaultSelected() {
    return this.hasAttribute('selected');
  }
  set defaultSelected(value) {
    reflect(this, 'selected', value);
  }
  attributeChanged(name) {
    if (name === 'selected' && !this.isSelectedDirty) {
      this.isSelected = this.hasAttribute('selected');
      this.select?.settle(this.isSelected ? this : null);
    }
  }
}

export class HTMLSelectElement extends Control {
  get type() {
    return this.multiple ? 'select-multiple' : 'select-one';
  }
  get multiple() {
    return this.hasAttribute('multiple');
  }
  set multiple(value) {
    reflect(this, 'multiple', value);
  }
  attributeChanged(name) {
    if (name === 'multiple') this.settle(null);
  }
  get options() {
    return descendants(this).filter(node => node.localName === 'option');
  }
  get value() {
    return this.options.find(option => option.isSelected)?.value ?? '';
  }
  set value(value) {
    let isFound = false;
    for (const option of this.options) {
      option.isSelected = !isFound && option.value === String(value);
      option.isSelectedDirty = true;
      isFound ||= option.isSelected;
    }
  }
  /** One option at most without `multiple`: `chosen`, else the last. Without one, the first that isn't disabled. */
  settle(chosen) {
    if (this.multiple) return;
    const {options} = this;
    const selected = options.filter(option => option.isSelected);
    if (selected.length > 0) {
      const last = chosen ?? selected[selected.length - 1];
      for (const option of selected) if (option !== last) option.isSelected = false;
    } else {
      const first = options.find(option => !option.disabled);
      if (first !== undefined) first.isSelected = true;
    }
  }
  reset() {
    for (const option of this.options) {
      option.isSelected = option.hasAttribute('selected');
      option.isSelectedDirty = false;
    }
    this.settle(null);
  }
}

export class HTMLButtonElement extends Control {
  get type() {
    const type = (this.getAttribute('type') ?? '').toLowerCase();
    return type === 'reset' || type === 'button' ? type : 'submit';
  }
}

export class HTMLFormElement extends Element {
  get elements() {
    return descendants(this).filter(node => node instanceof Control);
  }
  get method() {
    return this.getAttribute('method') ?? 'get';
  }
  reset() {
    if (!this.dispatchEvent(new Event('reset', {bubbles: true, cancelable: true}))) return;
    for (const control of this.elements) control.reset();
  }
  requestSubmit(submitter = null) {
    const event = new Event('submit', {bubbles: true, cancelable: true});
    event.submitter = submitter;
    if (this.dispatchEvent(event)) window.navigations++;
  }
}

/** The entries that a form sends, in the order of its controls. */
export class FormData {
  constructor(form, submitter) {
    this.list = [];
    for (const node of form?.elements ?? []) {
      if (node.name === '' || node.disabled) continue;
      const type = node.type;
      if (node.localName === 'select') {
        for (const option of node.options)
          if (option.isSelected && !option.disabled) this.list.push([node.name, option.value]);
      } else if (type === 'submit' || type === 'reset' || type === 'button') {
        if (node === submitter)
          this.list.push([node.name, node.value ?? node.getAttribute('value') ?? '']);
      } else if ((type !== 'checkbox' && type !== 'radio') || node.checked) {
        this.list.push([node.name, node.value]);
      }
    }
  }
  append(name, value) {
    this.list.push([name, String(value)]);
  }
  get(name) {
    return this.list.find(entry => entry[0] === name)?.[1] ?? null;
  }
  getAll(name) {
    return this.list.filter(entry => entry[0] === name).map(entry => entry[1]);
  }
}

/** Inserting or removing options and radio buttons changes what is chosen. */
const changed = (parent, child, isInserted) => {
  if (child.localName === 'option' || child.localName === 'optgroup') {
    for (let node = parent; node !== null; node = node.parentNode)
      if (node.localName === 'select') node.settle(null);
  }
  if (!isInserted) return;
  for (const node of descendants(child))
    if (node.localName === 'input' && node.isChecked) uncheckOthers(node);
};

/** What a click does before its listeners run, and how to undo it. */
const preActivate = node => {
  if (node.localName !== 'input' || isDisabled(node)) return null;
  if (node.type === 'checkbox') {
    const before = node.isChecked;
    setCheckedByUser(node, !before);
    return () => setCheckedByUser(node, before);
  }
  if (node.type === 'radio') {
    const before = node.isChecked ? node : getGroup(node).find(other => other.isChecked);
    setCheckedByUser(node, true);
    return () => {
      if (before === undefined) setCheckedByUser(node, false);
      else setCheckedByUser(before, true);
    };
  }
  return null;
};
const activate = (path, event, undo) => {
  const [target] = path;
  if (undo !== null) {
    if (event.defaultPrevented) undo();
    else if (target.isConnected) {
      target.dispatchEvent(new Event('input', {bubbles: true}));
      target.dispatchEvent(new Event('change', {bubbles: true}));
    }
    return;
  }
  const button = path.find(node => node instanceof HTMLButtonElement || node.localName === 'input');
  if (button === undefined || event.defaultPrevented || isDisabled(button)) return;
  if (button.form === null || !button.isConnected) return;
  if (button.type === 'submit') button.form.requestSubmit(button);
  if (button.type === 'reset') button.form.reset();
};
/** Not through `checked`: React replaces that property on the node to see what scripts write. */
const setCheckedByUser = (node, isChecked) => {
  node.isChecked = isChecked;
  node.isCheckedDirty = true;
  if (isChecked) uncheckOthers(node);
};

/** What a user does, with the events that the browser fires for it. */
export const user = {
  /** Replaces the text of an input or a textarea. The `change` event comes with the blur. */
  type(node, text) {
    if (isDisabled(node)) return;
    const before = node.dirtyValue ?? node.value;
    if (before === text) return;
    node.dirtyValue = node.localName === 'input' ? sanitize(node.type, text) : text;
    node.selectionStart = node.selectionEnd = node.dirtyValue.length;
    node.dispatchEvent(new InputEvent('input', {bubbles: true}));
  },
  /** Chooses an option. With `multiple` it toggles it. */
  choose(select, index) {
    const option = select.options[index];
    if (option === undefined || option.disabled || isDisabled(select)) return;
    if (!select.multiple && option.isSelected) return;
    for (const other of select.multiple ? [] : select.options) other.isSelected = false;
    option.isSelected = !option.isSelected;
    option.isSelectedDirty = true;
    select.dispatchEvent(new Event('input', {bubbles: true}));
    select.dispatchEvent(new Event('change', {bubbles: true}));
  },
  /** Moves the pointer between two nodes, `null` being outside of the window. */
  move(from, to) {
    const fire = (Type, node, type, relatedTarget) =>
      node?.dispatchEvent(new Type(type, {bubbles: true, cancelable: true, relatedTarget}));
    fire(PointerEvent, from, 'pointerout', to);
    fire(MouseEvent, from, 'mouseout', to);
    fire(PointerEvent, to, 'pointerover', from);
    fire(MouseEvent, to, 'mouseover', from);
  },
};

export class Document extends Node {
  constructor() {
    super(9, '#document', null);
    this.focused = null;
    this.readyState = 'complete';
    this.defaultView = null;
    this.oninput = null;
  }
  getParentTarget() {
    return this.defaultView;
  }
  createElement(name) {
    return create(this, name.toLowerCase(), HTML);
  }
  createElementNS(namespace, name) {
    return create(this, name, namespace);
  }
  createTextNode(text) {
    return new Text(3, '#text', this, text);
  }
  createComment(text) {
    return new Comment(8, '#comment', this, text);
  }
  get documentElement() {
    return this.childNodes.find(node => node.localName === 'html') ?? null;
  }
  get head() {
    return this.documentElement?.childNodes.find(node => node.localName === 'head') ?? null;
  }
  get body() {
    return this.documentElement?.childNodes.find(node => node.localName === 'body') ?? null;
  }
  get activeElement() {
    return this.focused ?? this.body;
  }
}
const classes = {
  input: HTMLInputElement,
  textarea: HTMLTextAreaElement,
  select: HTMLSelectElement,
  option: HTMLOptionElement,
  button: HTMLButtonElement,
  form: HTMLFormElement,
};
const create = (ownerDocument, name, namespace) =>
  new ((namespace === HTML ? classes[name] : undefined) ?? Element)(name, namespace, ownerDocument);

const entities = {amp: '&', lt: '<', gt: '>', quot: '"', '#x27': "'"};
const decode = text => text.replace(/&(amp|lt|gt|quot|#x27);/g, (_, name) => entities[name]);
/** Well-formed markup only, such as React's own. */
const parse = (root, html) => {
  let parent = root;
  for (const token of html.matchAll(
    /<!--([\s\S]*?)-->|<\/([\w-]+)>|<([\w-]+)((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*\/?>|([^<]+)/g,
  )) {
    const {ownerDocument} = root;
    if (token[1] !== undefined) parent.appendChild(ownerDocument.createComment(token[1]));
    else if (token[2] !== undefined) parent = parent.parentNode;
    else if (token[3] !== undefined) {
      const isSvg =
        token[3] === 'svg' || (parent.namespaceURI === SVG && parent.localName !== 'foreignObject');
      const node = create(ownerDocument, token[3], isSvg ? SVG : HTML);
      for (const attribute of token[4].matchAll(/([^\s=>/]+)(?:="([^"]*)")?/g)) {
        const value = decode(attribute[2] ?? '');
        if (attribute[1] === 'style') {
          for (const rule of value.split(';')) {
            const colon = rule.indexOf(':');
            if (colon > 0)
              node.style.setProperty(
                rule.slice(0, colon).trim(),
                rule
                  .slice(colon + 1)
                  .replace('!important', '')
                  .trim(),
              );
          }
          node.parsedStyle = {text: value, shown: showStyle(node.style)};
        } else node.setAttribute(attribute[1], value);
      }
      parent.appendChild(node);
      if (!VOID.has(token[3])) parent = node;
    } else parent.appendChild(ownerDocument.createTextNode(decode(token[5])));
  }
};

/** The markup of a node, with its attributes sorted. */
export const show = node => {
  if (node.nodeType === 3) return node.data;
  if (node.nodeType === 8) return `<!--${node.data}-->`;
  const attributes = Object.keys(node.attributeValues)
    .sort()
    .map(name => ` ${name}="${node.attributeValues[name]}"`);
  const style = showStyle(node.style);
  if (style !== '') attributes.push(` style="${style}"`);
  const open = `<${node.localName}${attributes.join('')}>`;
  if (VOID.has(node.localName)) return open;
  return `${open}${node.childNodes.map(show).join('')}</${node.localName}>`;
};

export class Window extends EventTarget {
  constructor() {
    super();
    this.event = undefined;
    /** How often the browser would have left the page to send a form. */
    this.navigations = 0;
    this.document = new Document();
    this.document.defaultView = this;
  }
  getSelection() {
    return {rangeCount: 0};
  }
}
export const window = new Window();
window.window = window;
window.self = window;
window.top = window;
export const document = window.document;
const html = document.createElement('html');
document.appendChild(html);
html.appendChild(document.createElement('head'));
html.appendChild(document.createElement('body'));

export class HTMLIFrameElement extends Element {}
