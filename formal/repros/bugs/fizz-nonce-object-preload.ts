// The `nonce` option takes a string or `{script, style}`, and React puts the nonce on what it writes
// for bootstrap scripts. With an object, the preload of a script in `bootstrapScripts` gets
// `nonce="[object Object]"`, so a Content Security Policy with nonces blocks it. The preload of
// `bootstrapModules` and both <script> elements get the nonce of scripts.
// `createRenderState` in ReactFizzConfigDOM.js passes `nonce` there, and `nonceScript` for modules.
// Since https://github.com/react/react/pull/32461, which added the object. No issue reports it.
import {Writable} from 'node:stream';
import {createElement as h} from 'react';
import {renderToPipeableStream} from 'react-dom/server';

let html = '';
await new Promise<void>(resolve => {
  const destination = new Writable({
    write(chunk, _encoding, done) {
      html += chunk;
      done();
    },
  });
  destination.on('finish', resolve);
  renderToPipeableStream(h('html', null, h('head'), h('body')), {
    nonce: {script: 'abc', style: 'def'} as any,
    bootstrapScripts: ['/classic.js'],
    bootstrapModules: ['/module.js'],
  }).pipe(destination);
});
for (const tag of html.match(/<link[^>]*>/g) ?? []) console.log(tag);
process.exit(html.includes('nonce="[object Object]"') ? 1 : 0);
