/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * View transitions and a simple layout for `Dom.js`. The 289 changes of `ViewTransitionEvents` gave the
 * same calls and pages in Chromium 159, WebKit 27.2 and Firefox 159, with Playwright.
 *
 * Layout: a page is a list of lines of 10 pixels. Each text is a line of its own, and an element is as
 * high as the lines in it. An inline element with a block in it has three boxes, two of them empty.
 * An image is a line too, and loads with `load`. A text with a `fontFamily` needs a font, which begins
 * to load with it and has loaded with `loadFont`. That is WebKit's way, where the status of the fonts
 * changes at once: in Chromium and Firefox only a layout begins it.
 * The window shows `innerHeight` pixels from `scrollY` on, and scrolls to the ends of the page only.
 *
 * A transition: https://drafts.csswg.org/css-view-transitions-1/#lifecycle. `capture` takes the old
 * page, runs the update and takes the new one, and `finish` ends the animation. Two elements with one
 * name at one of these moments skip the transition, as does `skip`, and the update always runs.
 */
const INLINE = new Set(['span', 'a', 'b', 'i', 'em']);

const listTexts = node =>
  node.nodeType === 3
    ? node.data === ''
      ? []
      : [node]
    : node.localName === 'img'
    ? [node]
    : node.childNodes.flatMap(listTexts);
const hasFont = node =>
  node !== null && (Boolean(node.style?.fontFamily) || hasFont(node.parentNode));
const isInside = (node, parent) => {
  for (let one = node; one !== null; one = one.parentNode) if (one === parent) return true;
  return false;
};
const isShown = node => {
  for (let one = node; one !== null; one = one.parentNode)
    if (one.style !== undefined && String(one.style.display ?? '').startsWith('none')) return false;
  return true;
};
const getDisplay = node => {
  const {display} = node.style;
  if (display !== undefined && display !== '') return display;
  return INLINE.has(node.localName) ? 'inline' : 'block';
};

const createPromise = () => {
  let state = 'pending';
  let value;
  let callbacks = [];
  const settle = (next, result) => {
    if (state !== 'pending') return;
    state = next;
    value = result;
    callbacks.forEach(queueMicrotask);
    callbacks = [];
  };
  return {
    resolve: () => settle('fulfilled'),
    reject: error => settle('rejected', error),
    then(onValue, onError) {
      const call = () => (state === 'fulfilled' ? onValue?.(value) : onError?.(value));
      if (state === 'pending') callbacks.push(call);
      else queueMicrotask(call);
    },
    finally(call) {
      this.then(call, call);
    },
  };
};

/** Puts the parts of the browser into a document of `Dom.js`. */
export const install = ({Element, document, window}, globals) => {
  const page = {
    /** The running transition, and where it is: 'capture', 'update' while it waits, or 'animate'. */
    phase: 'none',
    active: null,
    /** The names that two elements had at one time. */
    duplicates: [],
    started: 0,
    /** What the old and the new picture of the last transition have: names and their classes. */
    old: [],
    next: [],
    types: null,
    /** When the page changed, and when the animation began. */
    changedAt: -1,
    shownAt: -1,
  };
  const getLines = node => {
    const all = listTexts(document.body).filter(isShown);
    const own = all.filter(text => isInside(text, node));
    const isBefore = text => (node.compareDocumentPosition(text) & 2) !== 0;
    const top = own.length === 0 ? all.filter(isBefore).length : all.indexOf(own[0]);
    return {top, count: own.length};
  };
  const getRect = node => {
    const {top, count} = getLines(node);
    const isGone = !isShown(node);
    const [y, height, width] = isGone ? [0, 0, 0] : [top * 10 - window.scrollY, count * 10, 100];
    return {x: 0, y, width, height, top: y, left: 0, right: width, bottom: y + height};
  };
  const isBlockInInline = node =>
    getDisplay(node) === 'inline' &&
    node.childNodes.some(child => child.nodeType === 1 && getDisplay(child) === 'block');
  Object.defineProperties(Element.prototype, {
    getBoundingClientRect: {
      configurable: true,
      value() {
        return getRect(this);
      },
    },
    getClientRects: {
      configurable: true,
      value() {
        const rect = getRect(this);
        const empty = {...rect, height: 0};
        return isBlockInInline(this) ? [empty, rect, empty] : [rect];
      },
    },
    scrollIntoView: {
      configurable: true,
      value(alignToTop) {
        if (!isShown(this)) return;
        const {top, bottom} = getRect(this);
        window.scrollTo(
          0,
          window.scrollY + (alignToTop === false ? bottom - window.innerHeight : top),
        );
      },
    },
    // Of an <img>.
    complete: {
      configurable: true,
      get() {
        return this.isLoaded === true;
      },
    },
    decode: {
      configurable: true,
      value() {
        this.decoded ??= createPromise();
        return this.decoded;
      },
    },
    width: {
      configurable: true,
      get() {
        return Number(this.getAttribute('width') ?? 0);
      },
    },
    height: {
      configurable: true,
      get() {
        return Number(this.getAttribute('height') ?? 0);
      },
    },
    animate: {configurable: true, value: () => ({cancel() {}})},
    getAnimations: {configurable: true, value: () => []},
  });
  globals.getComputedStyle = node => ({
    display: getDisplay(node),
    position: node.style.position ?? 'static',
    paddingTop: '0px',
    paddingBottom: '0px',
    clipPath: 'none',
    overflow: 'visible',
    filter: 'none',
    mask: 'none',
    borderRadius: '0px',
  });
  globals.CSS = {escape: text => text.replace(/[^\w-]/g, char => `\\${char}`)};
  window.innerHeight = 1000;
  window.innerWidth = 1000;
  window.scrollX = window.scrollY = 0;
  window.scrollTo = (_, y) => {
    const {height} = getRect(document.body);
    window.scrollY = Math.max(0, Math.min(y, height - window.innerHeight));
  };
  /** A range over one text, which has one line. */
  document.createRange = () => {
    let text = null;
    return {
      selectNodeContents(node) {
        text = node;
      },
      getBoundingClientRect: () => getRect(text),
      getClientRects: () => (isShown(text) ? [getRect(text)] : []),
    };
  };
  const font = {isLoaded: false, ready: createPromise()};
  document.fonts = {
    get status() {
      const isNeeded = listTexts(document.body).some(text => hasFont(text) && isShown(text));
      return isNeeded && !font.isLoaded ? 'loading' : 'loaded';
    },
    ready: font.ready,
  };
  page.loadFont = () => {
    font.isLoaded = true;
    font.ready.resolve();
  };
  page.load = image => {
    image.isLoaded = true;
    image.dispatchEvent(new Event('load'));
    image.decode().resolve();
  };

  const getPicture = () => {
    const picture = [];
    const visit = node => {
      const {viewTransitionClass, viewTransitionName: name} = node.style ?? {};
      if (name !== undefined && name !== '' && name !== 'none' && isShown(node))
        picture.push({name, className: viewTransitionClass ?? ''});
      node.childNodes.forEach(visit);
    };
    visit(document.documentElement);
    return picture;
  };
  const getNames = () => getPicture().map(({name}) => name);
  const isUnique = () => {
    const names = getNames();
    const twice = names.filter((name, index) => names.indexOf(name) !== index);
    page.duplicates.push(...twice);
    return twice.length === 0;
  };
  const end = transition => {
    if (page.active === transition) {
      page.active = null;
      page.phase = 'none';
    }
  };
  const update = transition => {
    if (transition.isUpdated) return undefined;
    transition.isUpdated = true;
    transition.wait = transition.update();
    return transition.wait;
  };
  const show = transition => {
    if (page.active !== transition) return;
    if (!isUnique()) return void skip(transition, 'InvalidStateError');
    page.next = getPicture();
    page.phase = 'animate';
    page.shownAt = performance.now();
    transition.ready.resolve();
  };
  const skip = (transition, name) => {
    const error = Object.assign(new Error('Transition was skipped'), {name});
    end(transition);
    transition.ready.reject(error);
    queueMicrotask(() => {
      update(transition);
      if (transition.wait === undefined) transition.finished.resolve();
      else transition.wait.then(() => transition.finished.resolve());
    });
  };
  document.startViewTransition = ({update: run, types}) => {
    if (page.active !== null) skip(page.active, 'AbortError');
    const transition = {
      update: run,
      isUpdated: false,
      types,
      ready: createPromise(),
      finished: createPromise(),
      skipTransition() {
        if (page.active === transition) skip(transition, 'AbortError');
      },
    };
    page.active = transition;
    page.phase = 'capture';
    page.started++;
    return transition;
  };
  /** The next frame. */
  page.capture = () => {
    const transition = page.active;
    if (page.phase !== 'capture') return;
    if (!isUnique()) return void skip(transition, 'InvalidStateError');
    page.old = getPicture();
    page.next = [];
    page.types = transition.types;
    page.phase = 'update';
    const wait = update(transition);
    page.changedAt = performance.now();
    if (wait === undefined) show(transition);
    else wait.then(() => show(transition));
  };
  page.finish = () => {
    const transition = page.active;
    if (page.phase !== 'animate') return;
    end(transition);
    transition.finished.resolve();
  };
  /** The browser gives up, for example because the page is hidden. */
  page.skip = () => {
    if (page.active !== null) skip(page.active, 'AbortError');
  };
  page.getNames = getNames;
  return page;
};
