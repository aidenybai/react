// A selection in editable content is kept as two offsets in its text, and put back at them.
// @mutant react-dom-bindings/src/client/ReactDOMSelection.js :: ++indexWithinFocus === focusOffset => indexWithinFocus++ === focusOffset
// @mutant react-dom-bindings/src/client/getNodeForCharacterOffset.js :: nodeStart <= offset && nodeEnd >= offset => nodeStart <= offset && nodeEnd > offset
import {getProblem, law} from '../../src/dom-laws.ts';
import {check} from '../../src/World.ts';
import {Dom} from '../../src/dom.ts';
import getNodeForCharacterOffset from '../../.source/dom/packages/react-dom-bindings/src/client/getNodeForCharacterOffset.js';
import {getModernOffsetsFromPoints} from '../../.source/dom/packages/react-dom-bindings/src/client/ReactDOMSelection.js';

/** All laws hold for all arguments. */
export const holds = () => getProblem() === '';

type Shape = 0 | 1 | 2 | 3 | 4;
const shapes = [
  '',
  'ab',
  '<b>a</b>bc',
  '<p>a<i>bc</i></p><br><p></p>d',
  '<b></b><b><i>ab</i>c</b>',
];

interface Point {
  readonly node: any;
  readonly offset: number;
  /** How many characters are before it. */
  readonly before: number;
}

/** Every place where a selection can begin or end, in the order of the document. */
const getPoints = (node: any, before: number): Array<Point> => {
  if (node.nodeType === 3) {
    const length = node.nodeValue.length;
    return Array.from({length: length + 1}, (_, offset) => ({
      node,
      offset,
      before: before + offset,
    }));
  }
  const points = [{node, offset: 0, before}];
  let count = before;
  node.childNodes.forEach((child: any, index: number) => {
    points.push(...getPoints(child, count));
    count += child.textContent.length;
    points.push({node, offset: index + 1, before: count});
  });
  return points;
};

export const offsetsCountTheTextBefore = (shape: Shape) =>
  law(() => {
    const root = Dom.document.createElement('div');
    // A node before and after, which must not count.
    const parent = Dom.document.createElement('main');
    for (const node of [Dom.document.createTextNode('xy'), root, Dom.document.createTextNode('z')])
      parent.appendChild(node);
    root.innerHTML = shapes[shape];
    const points = getPoints(root, 0);
    for (const anchor of points) {
      for (const focus of points) {
        const offsets = getModernOffsetsFromPoints(
          root,
          anchor.node,
          anchor.offset,
          focus.node,
          focus.offset,
        );
        check(offsets !== null, 'a point is not found');
        check(offsets!.start === anchor.before && offsets!.end === focus.before, 'other offsets');
      }
      const place = getNodeForCharacterOffset(root, anchor.before) as any;
      if (root.textContent === '') continue;
      const same = points.find(point => point.node === place.node && point.offset === place.offset);
      check(same !== undefined && same.before === anchor.before, 'comes back at another character');
    }
  });
