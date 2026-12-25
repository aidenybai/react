// @mutant react-devtools-cdt-mcp/src/DevToolsCdtMcp.js :: if (toolGroup === null) { => if (true) {
// @mutant react-devtools-cdt-mcp/src/DevToolsCdtMcp.js :: registrations.delete(target); => void 0;
// @mutant react-devtools-cdt-mcp/src/DevToolsCdtMcp.js :: 'error' in objectResult && typeof objectResult.error !== 'string' => false
import {check} from '../../src/World.ts';
import '../../src/devtools-globals.ts';
import {
  buildToolGroup,
  register,
} from '../../.source/devtools/packages/react-devtools-cdt-mcp/src/DevToolsCdtMcp.js';

/** The tools with the arguments that Chrome gives, and what the facade gets. */
const calls = {
  react_get_component_tree: 'getComponentTree',
  react_get_component_by_uid: 'getComponentByUid',
  react_get_component_by_dom_element: 'getComponentByHostInstance',
  react_find_components: 'findComponents',
  react_get_component_source: 'getComponentSource',
  react_get_owner_stack_trace: 'getOwnerStackTrace',
  react_get_parent_stack: 'getParentStack',
  react_get_owner_stack: 'getOwnerStack',
  react_start_profiling: 'startProfiling',
  react_stop_profiling: 'stopProfiling',
  react_get_trace_overview: 'getTraceOverview',
  react_get_commit_report: 'getCommitReport',
};
type Name = keyof typeof calls;
/** The arguments of the longest call, and the names that Chrome gives them. */
const names: Record<Name, ReadonlyArray<string>> = {
  react_get_component_tree: ['depth', 'rootUid'],
  react_get_component_by_uid: ['uid', 'includeHooks'],
  react_get_component_by_dom_element: ['element'],
  react_find_components: ['name', 'rootUid', 'page', 'pageSize'],
  react_get_component_source: ['uid'],
  react_get_owner_stack_trace: ['uid'],
  react_get_parent_stack: ['uid'],
  react_get_owner_stack: ['uid'],
  react_start_profiling: ['traceName'],
  react_stop_profiling: [],
  react_get_trace_overview: ['traceName'],
  react_get_commit_report: ['traceName', 'commitIndex'],
};

/** What the facade answers. An error with a cause is an object there. */
type Answer = 'result' | 'list' | 'text' | 'error' | 'missing';
const answers: Record<Answer, unknown> = {
  result: {ok: 1},
  list: [1, 2],
  text: {error: 'Unknown uid'},
  error: {error: Object.assign(new Error('Failed.'), {cause: new Error('Why')}), at: 3},
  missing: {error: 'Host instance is required'},
};

/** Each tool passes on the arguments, as its schema names them, and answers with plain data. */
export const callsFacade = (name: Name, answer: Answer) => {
  const seen: Array<unknown> = [];
  const facade: Record<string, unknown> = {};
  for (const method of Object.values(calls))
    facade[method] = (...args: Array<unknown>) => {
      seen.push(method, ...args);
      return answers[answer];
    };
  const {tools} = (buildToolGroup as any)(facade);
  check(tools.length === Object.keys(calls).length, `there are ${tools.length} tools`);
  const tool = tools.find((other: any) => other.name === name);
  check(
    Object.keys(tool.inputSchema.properties).join() === names[name].join(),
    `${name} takes ${Object.keys(tool.inputSchema.properties).join()}`,
  );
  const values = names[name].map(argument => (argument === 'includeHooks' ? true : argument));
  const result = tool.execute(
    Object.fromEntries(names[name].map((argument, index) => [argument, values[index]])),
  );
  check(seen.join() === [calls[name], ...values].join(), `${name} calls ${JSON.stringify(seen)}`);
  const expected =
    answer === 'error'
      ? {error: 'Failed. Cause: Why', at: 3}
      : answer === 'list' && name === 'react_get_component_tree'
      ? {nodes: [1, 2]}
      : answer === 'missing' && name === 'react_get_component_by_dom_element'
      ? {error: 'DOM element is required'}
      : answers[answer];
  check(JSON.stringify(result) === JSON.stringify(expected), `${name}: ${JSON.stringify(result)}`);
};

/** A page, as Chrome sees it. */
const listeners: Array<(event: unknown) => void> = [];
const page = {
  addEventListener: (type: string, listener: (event: unknown) => void) => {
    if (type === 'devtoolstooldiscovery') listeners.push(listener);
  },
  removeEventListener: (_type: string, listener: (event: unknown) => void) => {
    listeners.splice(listeners.indexOf(listener), 1);
  },
};
/** Every registration keeps its tools, with the ids of components in them. */
let registration: any = null;
let group: unknown = null;
let registrations = 0;
let failure: string | null = null;

export const registerTools = () => {
  if (registration === null && registrations++ === 2) {
    registrations = 2;
    return;
  }
  const next = (register as any)(page);
  if (registration !== null && next !== registration) failure = 'a page registers twice';
  registration = next;
};
export const unregister = () => {
  if (registration === null) return;
  registration.unregister();
  registration.unregister();
  registration = null;
  group = null;
};
export const discover = () => {
  const found: Array<unknown> = [];
  for (const listener of listeners)
    listener({
      respondWith: (tools: unknown) => {
        found.push(tools);
      },
    });
  if (found.length !== (registration === null ? 0 : 1)) failure = `Chrome finds ${found.length}`;
  if (group !== null && found[0] !== group) failure = 'the tools are new';
  group = found[0] ?? null;
};
export const neverFails = () => failure === null;
