// @mutant react-devtools-shared/src/backend/NativeStyleEditor/setupNativeStyleEditor.js :: resolvedStyle = Object.assign({}, resolvedStyle, styleOverrides); => void 0;
// @mutant react-devtools-shared/src/backend/NativeStyleEditor/setupNativeStyleEditor.js :: path: ['style', lastLength, name], => path: ['style', 0, name],
// @mutant react-devtools-shared/src/backend/NativeStyleEditor/setupNativeStyleEditor.js :: path: ['style', lastIndex], => path: ['style', 0],
import {world} from '../../src/World.ts';
import '../../src/devtools-globals.ts';
import {isSame} from '../../src/devtools-values.ts';
import setupNativeStyleEditor from '../../.source/devtools/packages/react-devtools-shared/src/backend/NativeStyleEditor/setupNativeStyleEditor.js';
import {copyWithSet} from '../../.source/devtools/packages/react-devtools-shared/src/backend/utils/index.js';
import EventEmitter from '../../.source/devtools/packages/react-devtools-shared/src/events.js';

/** `sheet` is the number that `StyleSheet.create` returns, which stands for {top: 1}. */
type Style = 'object' | 'sheet' | 'list' | 'sheet last' | 'nested';
type Name = 'top' | 'left' | 'width';

const styles: Record<Style, unknown> = {
  object: {top: 1, left: 2},
  sheet: 5,
  list: [5, {left: 2}],
  'sheet last': [{left: 2}, 5],
  nested: [{left: 2}, [{top: 1}]],
};
/** What React Native does with a style. */
const flatten = (style: any): Record<string, unknown> => {
  if (style === 5) return {top: 1};
  if (Array.isArray(style)) return Object.assign({}, ...style.map(flatten));
  return style;
};
/** What a view sees. */
const show = (style: any): Record<string, unknown> =>
  Object.fromEntries(Object.entries(flatten(style)).filter(([, value]) => value !== undefined));

let style: unknown = null;
let instance: unknown = null;
const agent = new (EventEmitter as any)();
agent.getInstanceAndStyle = () => ({instance, style});
agent.overrideValueAtPath = ({path, value}: {path: Array<string | number>; value: unknown}) => {
  ({style} = (copyWithSet as any)({style}, path, value));
};
const bridge = new (EventEmitter as any)();
let answer: any = null;
bridge.send = (event: string, payload: any) => {
  if (event === 'NativeStyleEditor_styleAndLayout') answer = payload;
};
(setupNativeStyleEditor as any)(bridge, agent, flatten, null);

/** The editor keeps what it changed in a host view, so the check is an action that runs once. */
let isOver = false;
let failure: string | null = null;
export const neverFails = () => failure === null;

/**
 * An edit changes one attribute of a style and leaves the rest. The panel then gets the style that
 * the view has. A host view has the edits only, as `setNativeProps` says. A new name for an
 * attribute that is not in the last object of a list is left out: see
 * repros/bugs/devtools-rename-style.ts.
 */
export const edits = (
  kind: Style,
  isHost: boolean,
  edit: 'set' | 'rename' | 'delete',
  first: Name,
  second: Name,
) => {
  if (isOver || (edit === 'delete' && second !== 'top')) return;
  if (edit === 'rename' && kind === 'list' && !isHost && first === 'top') return;
  const expected = show(styles[kind]);
  if (edit === 'rename' && (second in expected || !(first in expected))) return;
  isOver = true;
  style = styles[kind];
  let native: Record<string, unknown> = {};
  instance = isHost
    ? {
        setNativeProps: (props: any) => {
          native = {...native, ...props.style};
        },
        measure: (receive: (...box: Array<number>) => void) => receive(0, 0, 10, 20, 3, 4),
      }
    : null;
  if (edit === 'set') {
    bridge.emit('NativeStyleEditor_setValue', {id: 2, rendererID: 1, name: first, value: 9});
    expected[first] = 9;
    // The other edits add to what a host view has.
    bridge.emit('NativeStyleEditor_setValue', {id: 2, rendererID: 1, name: second, value: 8});
    expected[second] = 8;
  } else {
    const newName = edit === 'rename' ? second : '';
    const value = expected[first];
    bridge.emit('NativeStyleEditor_renameAttribute', {
      id: 2,
      rendererID: 1,
      oldName: first,
      newName,
      value,
    });
    delete expected[first];
    if (edit === 'rename') expected[second] = value;
  }
  const what = `${edit} ${first} ${second} of ${kind}`;
  const seen = show(isHost ? [style, native] : style);
  if (!isSame(seen, expected)) failure = `${what}: ${JSON.stringify(seen)}`;
  while (world.runTimer());
  if (!isSame(show(answer.style), expected))
    failure = `${what} in the panel: ${JSON.stringify(answer)}`;
  if ((answer.layout === null) === isHost) failure = `${what} has the wrong layout`;
};
