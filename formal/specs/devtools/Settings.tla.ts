// @mutant react-devtools-shared/src/devtools/views/hooks.js :: if (key === event.key && storedValue !== newValue) { => if (false) {
// @mutant react-devtools-shared/src/devtools/views/Settings/SettingsContext.js :: updateThemeVariables(browserTheme, documentElements); => updateThemeVariables('light', documentElements);
// @mutant react-devtools-shared/src/devtools/views/Settings/SettingsContext.js :: displayDensity === 'compact' => displayDensity === 'comfortable'
// @mutant react-devtools-shared/src/devtools/views/Settings/SettingsModalContext.js :: hookSettings: value ? fetchHookSettings(store) : null => hookSettings: null
import {createRoot, flushSync, provide, React, world} from '../../src/devtools-react.ts';
import {storage} from '../../src/devtools-globals.ts';
import {dispatch, installEvents} from '../../src/devtools-events.ts';
import {
  BridgeContext,
  StoreContext,
} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/context.js';
import {
  COMFORTABLE_LINE_HEIGHT,
  COMPACT_LINE_HEIGHT,
} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/constants.js';
import {
  SettingsContext,
  SettingsContextController,
} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/Settings/SettingsContext.js';
import {
  SettingsModalContext,
  SettingsModalContextController,
} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/Settings/SettingsModalContext.js';
import EventEmitter from '../../.source/devtools/packages/react-devtools-shared/src/events.js';

type Theme = 'auto' | 'light' | 'dark';

installEvents();

/** The document of DevTools, and that of a panel, which the browser opens later. */
const createDocument = () => ({documentElement: {style: {scrollbarColor: ''}}});
const own = createDocument();
const panel = createDocument();
Object.assign(globalThis, {
  document: {...own, body: {}, querySelector: () => own.documentElement},
  getComputedStyle: () => ({getPropertyValue: () => ''}),
});

const sent: Array<string> = [];
const updates: Array<boolean> = [];
const bridge = new (EventEmitter as any)();
bridge.send = (event: string, payload: unknown) => {
  if (event === 'setTraceUpdatesEnabled') updates.push(payload as boolean);
  else sent.push(event);
};
const store = new (EventEmitter as any)();
store.getHookSettings = () => sent.push('getHookSettings');

let settings: any;
let modal: any;
const Reader = () => {
  settings = React.useContext(SettingsContext as any);
  modal = React.useContext(SettingsModalContext as any);
  return null;
};
const h = React.createElement as any;
const root = createRoot();
let browserTheme: 'light' | 'dark' = 'light';
let hasPanel = false;
const run = (change: () => void) => {
  flushSync(change);
  world.settle();
};
const render = () =>
  run(() =>
    root.render(
      provide(
        [
          [BridgeContext, bridge],
          [StoreContext, store],
        ],
        h(
          SettingsContextController,
          {browserTheme, componentsPortalContainer: hasPanel ? {ownerDocument: panel} : undefined},
          h(SettingsModalContextController, null, h(Reader)),
        ),
      ),
    ),
  );
render();

/** React numbers its tasks, so without a bound the states never end. */
const limit = 3;
let steps = 0;
const canStep = () => steps < limit && ++steps > 0;

/** What the user chose last. */
const chosen = {theme: 'auto' as Theme, isCompact: true, namesHooks: false, showsUpdates: false};

export const setTheme = (theme: Theme) => {
  if (theme === chosen.theme || !canStep()) return;
  chosen.theme = theme;
  run(() => settings.setTheme(theme));
};
export const switchDensity = () => {
  if (!canStep()) return;
  chosen.isCompact = !chosen.isCompact;
  run(() => settings.setDisplayDensity(chosen.isCompact ? 'compact' : 'comfortable'));
};
export const switchHookNames = () => {
  if (!canStep()) return;
  chosen.namesHooks = !chosen.namesHooks;
  run(() => settings.setParseHookNames(chosen.namesHooks));
};
export const switchUpdates = () => {
  if (!canStep()) return;
  chosen.showsUpdates = !chosen.showsUpdates;
  run(() => settings.setTraceUpdatesEnabled(chosen.showsUpdates));
};

/** DevTools in another window writes a setting, and the browser tells this one. */
const writeElsewhere = (key: string, value: unknown) => {
  storage.set(key, JSON.stringify(value));
  run(() => dispatch({type: 'storage', key} as any));
};
export const setThemeElsewhere = (theme: Theme) => {
  if (theme === chosen.theme || !canStep()) return;
  chosen.theme = theme;
  writeElsewhere('React::DevTools::theme', theme);
};
export const switchUpdatesElsewhere = () => {
  if (!canStep()) return;
  chosen.showsUpdates = !chosen.showsUpdates;
  writeElsewhere('React::DevTools::traceUpdatesEnabled', chosen.showsUpdates);
};

export const switchBrowserTheme = () => {
  if (!canStep()) return;
  browserTheme = browserTheme === 'light' ? 'dark' : 'light';
  render();
};
export const openPanel = () => {
  if (hasPanel || !canStep()) return;
  hasPanel = true;
  render();
};

/** What the dialog has got. It asks each time that it opens. */
let isOpen = false;
let names: string | null = null;
let version = 0;
let hookVersion: number | null = null;
export const toggleDialog = () => {
  if (!canStep()) return;
  isOpen = !isOpen;
  names = null;
  hookVersion = null;
  run(() => modal.setIsModalShowing(isOpen));
  modal.environmentNames?.then((value: Array<string>) => {
    names = value.join();
  });
  modal.hookSettings?.then((value: {version: number}) => {
    hookVersion = value.version;
  });
};
export const answer = () => {
  const event = sent.shift();
  if (event === undefined) return;
  version++;
  if (event === 'getEnvironmentNames') bridge.emit('environmentNames', ['Server', String(version)]);
  else store.emit('hookSettings', {version});
};

export const showsChoices = () =>
  settings.theme === chosen.theme &&
  settings.displayDensity === (chosen.isCompact ? 'compact' : 'comfortable') &&
  settings.lineHeight === (chosen.isCompact ? COMPACT_LINE_HEIGHT : COMFORTABLE_LINE_HEIGHT) &&
  settings.parseHookNames === chosen.namesHooks &&
  settings.traceUpdatesEnabled === chosen.showsUpdates;

/** The backend hears of each change once. */
export const tellsBackend = () =>
  updates.every((update, index) => update === (index % 2 === 1)) &&
  updates.at(-1) === chosen.showsUpdates;

export const colorsDocuments = () => {
  const theme = chosen.theme === 'auto' ? browserTheme : chosen.theme;
  const color = `var(--${theme}-color-scroll-thumb) var(--${theme}-color-scroll-track)`;
  return (
    own.documentElement.style.scrollbarColor === color &&
    panel.documentElement.style.scrollbarColor === (hasPanel ? color : '')
  );
};

/** The dialog has what it asked for once the answers are there, and leaves no listener. */
export const answersDialog = () =>
  modal.isModalShowing === isOpen &&
  (modal.environmentNames !== null) === isOpen &&
  (modal.hookSettings !== null) === isOpen &&
  (sent.length > 0 || !isOpen || (names !== null && hookVersion !== null));

export const neverThrows = () => root.errors.length === 0;
