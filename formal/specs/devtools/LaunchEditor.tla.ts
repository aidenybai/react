// @mutant react-devtools-core/src/editor.js :: return ['-g', filePath + ':' + lineNumber]; => return [filePath];
// @mutant react-devtools-core/src/editor.js :: if (existsSync(joinedPath)) { => if (true) {
// @mutant react-devtools-core/src/editor.js :: if (lineNumber && isNaN(lineNumber)) { => if (false) {
import '../../src/devtools-globals.ts';
import {machine} from '../../.source/devtools/formal/host/editor-node.js';
import {
  doesFilePathExist,
  launchEditor,
} from '../../.source/devtools/packages/react-devtools-core/src/editor.js';

type Editor = 'Atom.app' | 'Sublime Text.app' | 'Visual Studio Code.app' | 'Preview.app';

/** What `ps x` says on a Mac while an editor runs. */
const programs: Record<Editor, string> = {
  'Atom.app': 'Contents/MacOS/Atom',
  'Sublime Text.app': 'Contents/MacOS/Sublime Text',
  'Visual Studio Code.app': 'Contents/MacOS/Electron',
  'Preview.app': 'Contents/MacOS/Preview',
};
/** How an editor wants to hear about a file with a line, and without one. */
const commands: Record<Editor, readonly [withLine: string, withoutLine: string]> = {
  'Atom.app': ['atom /shop/app.js:7', 'atom /shop/app.js'],
  'Sublime Text.app': [
    '/Applications/Sublime Text.app/Contents/SharedSupport/bin/subl /shop/app.js:7',
    '/Applications/Sublime Text.app/Contents/SharedSupport/bin/subl /shop/app.js',
  ],
  'Visual Studio Code.app': ['code -g /shop/app.js:7', 'code /shop/app.js'],
  'Preview.app': ['', ''],
};

/** The check starts programs, which are state, so it is an action that runs once. */
let isOver = false;
let failure: string | null = null;
export const neverFails = () => failure === null;

/**
 * DevTools finds the file of a component in the folders of the project, and the editor that runs.
 * tla-ts takes `process.env.EDITOR` for `undefined`, so the editors that need it are left out.
 */
export const opensFile = (
  editor: Editor,
  file: 'app.js' | '/shop/app.js',
  place: 'line 7' | 'no line' | 'no number',
  isThere: boolean,
) => {
  if (isOver) return;
  isOver = true;
  machine.files = isThere ? (['/shop/app.js'] as any) : [];
  machine.processes = `1 ?? /sbin/launchd\n2 ?? /Applications/${editor}/${programs[editor]}\n`;
  const line = place === 'line 7' ? 7 : place === 'no line' ? 0 : 'x & y';
  const folders = ['/other', '/shop'];
  if ((doesFilePathExist as any)(file, folders) !== isThere)
    failure = `${file} is there: ${!isThere}`;
  (launchEditor as any)(file, line, folders);
  const seen = (machine.started as Array<any>)
    .map(({command, args}) => [command, ...args].join(' '))
    .join();
  const expected = isThere && place !== 'no number' ? commands[editor][line === 7 ? 0 : 1] : '';
  if (seen !== expected) failure = `${seen} instead of ${expected}`;
};
