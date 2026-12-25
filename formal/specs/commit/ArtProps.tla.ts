// @mutant react-art/src/ReactFiberConfigART.js :: pooledTransform.transform(props.transform); => void 0;
// @mutant react-art/src/ReactFiberConfigART.js :: if (prevProps.fill !== props.fill) { => if (prevProps.fill === undefined && prevProps.fill !== props.fill) {
import {world} from '../../src/World.ts';
import * as Art from '../../.source/commit-art/formal/host/ArtMode.js';
import * as React from '../../.source/commit-art/packages/react/src/ReactClient.js';
import * as ReactART from '../../.source/commit-art/packages/react-art/src/ReactART.js';

/**
 * How the props of a Shape place and fill it, after a first render and after an update from any other
 * props. The expected place is the product of the matrices for `x` and `y`, the rotation around the
 * origin, the scale and `transform`.
 */
type Place =
  | 'nowhere'
  | 'moved'
  | 'turned'
  | 'turned around a point'
  | 'scaled'
  | 'stretched'
  | 'transformed'
  | 'all';
type Fill = 'nothing' | 'color' | 'linear' | 'radial' | 'pattern';
/** `[xx, yx, xy, yy, x, y]` */
type Matrix = readonly [number, number, number, number, number, number];

const {Surface, Shape, LinearGradient, RadialGradient, Pattern}: any = ReactART;
const {art}: any = Art;
const places: Readonly<Record<Place, any>> = {
  nowhere: {},
  moved: {x: 3, y: 4},
  turned: {rotation: 90, originX: 0, originY: 0},
  'turned around a point': {x: 1, rotation: 180, originX: 5, originY: 7},
  scaled: {scale: 2},
  stretched: {scale: 2, scaleX: 3, y: 1},
  transformed: {transform: {xx: 1, yx: 2, xy: 3, yy: 4, x: 5, y: 6}},
  all: {
    ...{x: 3, y: 4, rotation: 270, originX: 1, originY: 2, scaleY: 5},
    transform: {xx: 1, yx: 2, xy: 3, yy: 4, x: 5, y: 6},
  },
};
const fills: Readonly<Record<Fill, {fill: unknown; filled: ReadonlyArray<unknown>}>> = {
  nothing: {fill: undefined, filled: []},
  color: {fill: 'red', filled: ['color', 'red']},
  linear: {
    fill: new LinearGradient(['red', 'blue'], 1, 2, 3, 4),
    filled: ['linear', ['red', 'blue'], 1, 2, 3, 4],
  },
  radial: {
    fill: new RadialGradient(['red'], 1, 2, 3, 4, 5, 6),
    filled: ['radial', ['red'], 1, 2, 3, 4, 5, 6],
  },
  pattern: {fill: new Pattern('url', 1, 2, 3, 4), filled: ['image', 'url', 1, 2, 3, 4]},
};

const multiply = ([a, b, c, d, e, f]: Matrix, [g, h, i, j, k, l]: Matrix): Matrix => [
  a * g + c * h,
  b * g + d * h,
  a * i + c * j,
  b * i + d * j,
  a * k + c * l + e,
  b * k + d * l + f,
];
const move = (x: number, y: number): Matrix => [1, 0, 0, 1, x, y];
/** Quarters of a turn, for which the sine and the cosine are whole numbers. */
const turns: Readonly<Record<number, Matrix>> = {
  0: move(0, 0),
  90: [0, 1, -1, 0, 0, 0],
  180: [-1, 0, 0, -1, 0, 0],
  270: [0, -1, 1, 0, 0, 0],
};
const getMatrix = (place: Place): Matrix => {
  const {x = 0, y = 0, rotation = 0, originX = 0, originY = 0, scale = 1, ...rest} = places[place];
  const {
    scaleX = scale,
    scaleY = scale,
    transform = {xx: 1, yx: 0, xy: 0, yy: 1, x: 0, y: 0},
  } = rest;
  return [
    move(x, y),
    move(originX, originY),
    turns[rotation],
    move(-originX, -originY),
    [scaleX, 0, 0, scaleY, 0, 0] as const,
    [transform.xx, transform.yx, transform.xy, transform.yy, transform.x, transform.y] as const,
  ].reduce<Matrix>(multiply, move(0, 0));
};

let isUsed = false;
let problem = '';
const expect = (what: string, got: unknown, wanted: unknown) => {
  if (JSON.stringify(got) !== JSON.stringify(wanted) && problem === '') {
    problem = `${what} is ${JSON.stringify(got)}, not ${JSON.stringify(wanted)}`;
  }
};
// `Surface` is a component of the renderer around it, which is this function here.
const createSurface = () => {
  const surface = new Surface({});
  surface._reactInternals = {tag: 1, type: Surface, return: null};
  const setProps = (props: unknown) => {
    const before = surface.props;
    surface.props = props;
    if (surface._surface === undefined) surface.componentDidMount();
    else surface.componentDidUpdate(before);
    world.settle();
  };
  return {surface, setProps};
};

const draw = (steps: ReadonlyArray<readonly [Place, Fill]>) => {
  if (isUsed) return;
  isUsed = true;
  const {surface, setProps} = createSurface();
  for (const [place, fill] of steps) {
    const shape = React.createElement(Shape, {...places[place], fill: fills[fill].fill, d: 'M0 0'});
    setProps({width: 1, height: 1, children: shape});
    const [node] = surface._surface.nodes;
    // A sine of a computer is not quite zero for half a turn.
    const round = (value: number) => Math.round(value * 1000) / 1000 + 0;
    const matrix = [node.xx, node.yx, node.xy, node.yy, node.x, node.y].map(round);
    expect(
      `The matrix for ${place}`,
      matrix,
      getMatrix(place).map(value => value + 0),
    );
    // A shape that loses its fill gets `undefined` as its color.
    const isEmpty = fill === 'nothing' && (node.filled ?? ['color', undefined])[1] === undefined;
    if (!isEmpty) expect(`The fill for ${fill}`, node.filled, fills[fill].filled);
  }
};
export const place = (first: Place, second: Place) =>
  draw([
    [first, 'color'],
    [second, 'color'],
  ]);
export const fill = (first: Fill, second: Fill) =>
  draw([
    ['nowhere', first],
    ['moved', second],
  ]);

/** The size of the drawing follows the props, and nothing is left of it in the end. */
export const resize = (width: 1 | 2, height: 1 | 2) => {
  if (isUsed) return;
  isUsed = true;
  const {surface, setProps} = createSurface();
  const children = React.createElement(Shape, {d: 'M0 0'});
  setProps({width: 1, height: 1, children});
  setProps({width, height, children});
  expect('The size', [surface._surface.width, surface._surface.height], [width, height]);
  surface.componentWillUnmount();
  world.settle();
  expect('What is left', surface._surface.nodes.length, 0);
};

export const followsTheProps = () => problem === '' && art.problems.length === 0;
