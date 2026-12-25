/**
 * `Children.map` gives two of its elements the same key.
 *
 * Promised by https://react.dev/reference/react/Children#children-map: the keys of returned
 * elements are combined with the key of the original item, and "their keys only need to be unique
 * locally amongst each other".
 *
 * What happens: the key of an element in a returned array is `<child>/<key in the array>`, and the
 * key of a returned element that isn't in an array is `<its key>/<child>`. An element with the key
 * `.0`, which is what `Children.toArray` gives the first child, makes both the same text. React
 * then warns about duplicate keys, and duplicates or omits one of them.
 */
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {Children, createElement} = require('react');

const icons = Children.toArray(createElement('i'));
const children = [createElement('header'), createElement('main', {key: 'main'})];
const mapped = Children.map(children, (child: any) =>
  child.type === 'header' ? [createElement('hr', {key: 'main'})] : icons[0],
);
const keys = mapped.map((element: any) => element.key);

if (new Set(keys).size === keys.length) {
  console.log(`fixed: the keys differ: ${keys.join(' ')}`);
} else {
  console.log(`bug: two elements have the same key: ${keys.join(' ')}`);
  process.exitCode = 1;
}
