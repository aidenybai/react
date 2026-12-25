/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** Props of an <a> with the attributes that React gives it, for the checks of hydration. */
export const pool: ReadonlyArray<readonly [object, Readonly<Record<string, string>>]> = [
  [{}, {}],
  [{title: 'a'}, {title: 'a'}],
  [{title: 'b'}, {title: 'b'}],
  [{title: ''}, {title: ''}],
  [
    {title: 'a', className: 'a'},
    {title: 'a', class: 'a'},
  ],
  [{className: 'a b'}, {class: 'a b'}],
  [{hidden: true}, {hidden: ''}],
  [{tabIndex: 0}, {tabindex: '0'}],
  [{href: '/a'}, {href: '/a'}],
  [
    {href: '/b', 'data-a': true},
    {href: '/b', 'data-a': 'true'},
  ],
  [
    {'data-a': 'a', download: true},
    {'data-a': 'a', download: ''},
  ],
  [{download: 'a'}, {download: 'a'}],
  [
    {'aria-label': 'a"&<', foo: 1},
    {'aria-label': 'a"&<', foo: '1'},
  ],
  [{style: {color: 'red'}}, {style: 'color:red'}],
  [{style: {color: 'blue', marginTop: 1}}, {style: 'color:blue;margin-top:1px'}],
  [
    {style: {color: 'red'}, contentEditable: false},
    {style: 'color:red', contenteditable: 'false'},
  ],
];

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
/** What the server sends for them: `Props` and `Markup` check that. */
export const toHtml = (attributes: Readonly<Record<string, string>>): string =>
  `<a${Object.keys(attributes)
    .map(name => ` ${name}="${escape(attributes[name]!)}"`)
    .join('')}>x</a>`;

export const areSame = (one: Readonly<Record<string, string>>, other: typeof one): boolean =>
  [...Object.keys(one), ...Object.keys(other)].every(name => one[name] === other[name]);

/** The attributes of a node, with the style as React writes it. */
export const getAttributes = (node: any): Record<string, string> => {
  const attributes: Record<string, string> = {};
  for (const {name} of [...Array(node.attributes.length).keys()].map(
    index => node.attributes[index],
  ))
    attributes[name] = node
      .getAttribute(name)
      .replace(/: /g, ':')
      .replace(/; ?/g, ';')
      .replace(/;$/, '');
  return attributes;
};
