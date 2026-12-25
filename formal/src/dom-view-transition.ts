/** `<ViewTransition>` on the browser of `host/ViewTransition.js`. Import it in place of `dom.ts`. */
import {Dom} from './browser.ts';
import {install} from '../host/ViewTransition.js';

type Picture = ReadonlyArray<{readonly name: string; readonly className: string}>;
interface Page {
  readonly phase: 'none' | 'capture' | 'update' | 'animate';
  readonly duplicates: ReadonlyArray<string>;
  readonly started: number;
  readonly old: Picture;
  readonly next: Picture;
  readonly changedAt: number;
  readonly shownAt: number;
  readonly types: ReadonlyArray<string> | null;
  readonly capture: () => void;
  readonly finish: () => void;
  readonly skip: () => void;
  readonly load: (image: unknown) => void;
  readonly loadFont: () => void;
  readonly getNames: () => ReadonlyArray<string>;
}
export const page = install(Dom, globalThis) as unknown as Page;
export * from './dom.ts';
