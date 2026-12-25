// @mutant react-devtools-shared/src/hooks/astUtils.js :: hook.node.init.property.value === 0 => hook.node.init.property.value === 1
// @mutant react-devtools-shared/src/hooks/astUtils.js :: hookStack.shift(); => void 0;
// @mutant react-devtools-shared/src/hooks/generateHookMap.js :: nameIndex = names.length - 1; => nameIndex = 0;
import {parse} from '@babel/parser';
import '../../src/devtools-globals.ts';
import '../../host/text-decoder.js';
import {getHookName} from '../../.source/devtools/packages/react-devtools-shared/src/hooks/astUtils.js';
import {
  decodeHookMap,
  generateEncodedHookMap,
} from '../../.source/devtools/packages/react-devtools-shared/src/hooks/generateHookMap.js';
import {getHookNameForLocation} from '../../.source/devtools/packages/react-devtools-shared/src/hooks/getHookNameForLocation.js';

/** How a component keeps what a Hook returns, with `$` in place of a number. */
const forms = {
  state: {code: 'const [a$, setA$] = useState(0);', name: 'a$'},
  ref: {code: 'const b$ = React.useRef(null);', name: 'b$'},
  later: {code: 'const c$ = useState(0);\n  const [d$, setD$] = c$;', name: 'd$'},
  members: {
    code: 'const e$ = useState(0);\n  const f$ = e$[0];\n  const setF$ = e$[1];',
    name: 'f$',
  },
  whole: {code: 'const g$ = useReducer(h$, 0);', name: 'g$'},
  setter: {code: 'const [, setI$] = useState(0);', name: null},
  effect: {code: 'useEffect(() => {}, []);', name: null},
  fields: {code: 'const {j$} = useQuery(0);', name: null},
  custom: {code: 'const k$ = useCustom();', name: 'k$'},
  pair: {code: 'let l$ = useId(), m$ = 1;', name: 'l$'},
};
type Form = keyof typeof forms;
/** What comes after: a declaration of one line, one of several, and none. */
type Next = 'state' | 'members' | 'effect';
type Last = 'state' | 'members';

const createProgram = (used: ReadonlyArray<Form>) => {
  const lines = used
    .map((form, index) => forms[form].code.replaceAll('$', String(index)))
    .join('\n  ');
  const text = `import React from 'react';\nfunction App() {\n  ${lines}\n  return null;\n}`;
  const calls: Array<{line: number; column: number}> = [];
  text.split('\n').forEach((line, index) => {
    const found = line.search(/\buse[A-Z]/);
    if (found >= 0) calls.push({line: index + 1, column: found});
  });
  const names = used.map((form, index) => forms[form].name?.replaceAll('$', String(index)) ?? null);
  return {text, ast: parse(text, {sourceType: 'module'}), calls, names};
};

/** Babel keeps what it saw, so each check is an action that runs once, from the start. */
let isOver = false;
let failure: string | null = null;
const compare = (seen: ReadonlyArray<string | null>, expected: ReadonlyArray<string | null>) => {
  isOver = true;
  if (seen.join() !== expected.join()) failure = `${seen.join()} instead of ${expected.join()}`;
};

/** DevTools shows each Hook with the variable that has its value, from the source of the component. */
export const namesHooks = (first: Form, second: Next, third: Last) => {
  if (isOver) return;
  const used = [first, second, third];
  const {text, ast, calls, names} = createProgram(used);
  const seen = used.map((form, index) => {
    const {line, column} = calls[index];
    const id = form === 'custom' || form === 'fields' ? null : index;
    // A stack has the column after the one of the syntax tree.
    return (getHookName as any)({id}, ast, text, line, column + 1);
  });
  compare(seen, names);
};

/**
 * The names in an extended source map are the same. After a declaration without a
 * name the map can be wrong: see repros/undecided/devtools-hook-map.ts.
 */
export const mapsNames = (first: Form, second: Next, third: Last) => {
  if (isOver || first === 'setter' || first === 'fields') return;
  const {ast, calls, names} = createProgram([first, second, third]);
  const map = (decodeHookMap as any)((generateEncodedHookMap as any)(ast));
  compare(
    calls.map(call => (getHookNameForLocation as any)(call, map)),
    names,
  );
};

export const neverFails = () => failure === null;
