/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/**
 * What a Server Component logs is printed in the browser with a badge, and DevTools
 * lists it as an error of that component: "Our UI doesn't support formatted logs. We
 * remove the formatting" (`onErrorOrWarning` in `flight/renderer.js`). It looks for the
 * badge with a space after it. When the first argument isn't a string, as in
 * `console.error(error)`, React writes the badge without one
 * (`ReactClientConsoleConfigBrowser.js`), and the message starts with CSS.
 */
import {check, finish, settle, until} from '../../src/devtools-repro.ts';
import {inspect, start} from '../../src/devtools-page.ts';
import {openServerPage, renderOnServer} from '../../src/devtools-server.ts';

const response = renderOnServer("console.error('plain', 1); console.error(new Error('broken'));");
const devtools = await start();
const show = openServerPage(devtools);
await settle();
show(response);
const {id} = await until('DevTools shows the component', () => devtools.find('Article'));
const {value} = await inspect(devtools, id);
const messages: Array<string> = value.errors.map(([message]: [string]) => message);
console.log(messages.join('\n'));
check(messages.length === 2 && messages[0] === 'plain 1', 'DevTools does not list the errors');
finish(
  messages[1].replace(/^%cbackground:.*%c {2}Server {3}/, '%c... Server '),
  'Error: broken',
  '%c... Server Error: broken',
  'the message starts with the CSS of the badge',
);
