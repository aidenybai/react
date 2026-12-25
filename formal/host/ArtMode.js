/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * `art/core/transform`, `art/modes/current` and `art/modes/fast-noSideEffects`: the nodes of ART as
 * plain objects, with the tree of its `core/tree` module and no canvas under them. The transforms do
 * what those of ART do, which `src/commit-art.test.ts` checks: tla-ts can't load ART's own
 * (repros/gaps/commit-arguments-in-closure.tla.ts).
 */
export class Transform {
  constructor() {
    this.transformTo(1, 0, 0, 1, 0, 0);
  }
  transformTo(xx, yx, xy, yy, x, y) {
    if (xx && typeof xx === 'object') {
      return this.transformTo(xx.xx, xx.yx, xx.xy, xx.yy, xx.x, xx.y);
    }
    return Object.assign(this, {
      xx: xx ?? 1,
      yx: yx || 0,
      xy: xy || 0,
      yy: yy ?? 1,
      x: (x ?? this.x) || 0,
      y: (y ?? this.y) || 0,
    });
  }
  transform(xx, yx, xy, yy, x, y) {
    if (xx && typeof xx === 'object') {
      return this.transform(xx.xx, xx.yx, xx.xy, xx.yy, xx.x, xx.y);
    }
    return this.transformTo(
      this.xx * xx + this.xy * yx,
      this.yx * xx + this.yy * yx,
      this.xx * xy + this.xy * yy,
      this.yx * xy + this.yy * yy,
      this.xx * (x || 0) + this.xy * (y || 0) + this.x,
      this.yx * (x || 0) + this.yy * (y || 0) + this.y,
    );
  }
  /** Along the axes from before a rotation or a scale. */
  move(x, y) {
    this.x += x || 0;
    this.y += y || 0;
    return this;
  }
  /** React passes an origin too, which ART ignores. */
  scale(x, y) {
    return this.transform(x, 0, 0, y ?? x, 0, 0);
  }
  rotate(degrees, x, y) {
    if (x == null || y == null) {
      x = (this.left || 0) + (this.width || 0) / 2;
      y = (this.top || 0) + (this.height || 0) / 2;
    }
    const radians = (degrees * Math.PI) / 180;
    const sin = Math.sin(radians);
    const cos = Math.cos(radians);
    this.transform(1, 0, 0, 1, x, y);
    return this.transformTo(
      cos * this.xx - sin * this.yx,
      sin * this.xx + cos * this.yx,
      cos * this.xy - sin * this.yy,
      sin * this.xy + cos * this.yy,
      this.x,
      this.y,
    ).transform(1, 0, 0, 1, -x, -y);
  }
}

export const art = {problems: []};

class Node extends Transform {
  constructor(kind) {
    super();
    Object.assign(this, {kind, parentNode: null, nodes: [], isVisible: true, listeners: []});
  }
  inject(container) {
    if (this.parentNode !== null) this.eject();
    this.parentNode = container;
    container.nodes.push(this);
    return this;
  }
  injectBefore(sibling) {
    if (this.parentNode !== null) this.eject();
    const parent = sibling.parentNode;
    if (parent === null) art.problems.push('A node goes before one that is nowhere');
    this.parentNode = parent;
    parent.nodes.splice(parent.nodes.indexOf(sibling), 0, this);
    return this;
  }
  eject() {
    if (this.parentNode === null) art.problems.push('A node leaves twice');
    else this.parentNode.nodes.splice(this.parentNode.nodes.indexOf(this), 1);
    this.parentNode = null;
    return this;
  }
  subscribe(type, listener) {
    const entry = {type, listener};
    this.listeners.push(entry);
    return () => {
      this.listeners.splice(this.listeners.indexOf(entry), 1);
    };
  }
  indicate(cursor, title) {
    Object.assign(this, {cursor, title});
  }
  blend(opacity) {
    this.opacity = opacity;
  }
  show() {
    this.isVisible = true;
  }
  hide() {
    this.isVisible = false;
  }
  fill(...values) {
    this.filled = ['color', ...values];
  }
  fillLinear(...values) {
    this.filled = ['linear', ...values];
  }
  fillRadial(...values) {
    this.filled = ['radial', ...values];
  }
  fillImage(...values) {
    this.filled = ['image', ...values];
  }
  stroke(...values) {
    this.line = values;
  }
  draw(...values) {
    this.drawn = values;
  }
}

export default {
  setCurrent() {},
  Transform,
  Surface: Object.assign(
    (width, height, tag) => ({
      kind: 'Surface',
      nodes: [],
      parentNode: null,
      width,
      height,
      tag,
      renders: 0,
      resize(nextWidth, nextHeight) {
        Object.assign(this, {width: nextWidth, height: nextHeight});
      },
      render() {
        this.renders++;
      },
    }),
    {tagName: 'canvas'},
  ),
  ClippingRectangle: () => new Node('ClippingRectangle'),
  Group: () => new Node('Group'),
  Shape: () => new Node('Shape'),
  Text: () => new Node('Text'),
  Path: class Path {},
};
