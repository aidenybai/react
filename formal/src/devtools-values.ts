/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** Plain data for the checks of DevTools: tla-ts has no `structuredClone` or `isDeepStrictEqual`. */

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** What `postMessage` makes of objects, lists and primitive values. */
export const clone = (value: any): any => {
  if (!isObject(value)) return value;
  if (Array.isArray(value)) return value.map(clone);
  const copy: Record<string, unknown> = {};
  for (const key of Object.keys(value)) copy[key] = clone(value[key]);
  return copy;
};

/** Whether two values have the same own properties, whatever their order, and the same primitives. */
export const isSame = (one: unknown, other: unknown): boolean => {
  if (!isObject(one) || !isObject(other)) return Object.is(one, other);
  if (one instanceof Map && other instanceof Map)
    return isSame([...one.entries()], [...other.entries()]);
  const keys = Reflect.ownKeys(one) as Array<string>;
  return (
    Array.isArray(one) === Array.isArray(other) &&
    keys.length === Reflect.ownKeys(other).length &&
    keys.every(key => Object.hasOwn(other, key) && isSame(one[key], other[key]))
  );
};
