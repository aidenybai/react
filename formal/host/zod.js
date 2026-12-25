/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The part of `zod/v4` that React Compiler reads its options with. The package takes tla-ts more than
 * a minute to load. `specs/compiler/fuzz.ts` checks that both give the same options.
 */
class Schema {
  constructor(read) {
    this.read = read;
  }
  parse(value) {
    const result = this.safeParse(value);
    if (!result.success) throw result.error;
    return result.data;
  }
  safeParse(value) {
    try {
      return {success: true, data: this.read(value)};
    } catch (error) {
      return {success: false, error};
    }
  }
  default(own) {
    return new Schema(value => (value === undefined ? own : this.read(value)));
  }
  optional() {
    return new Schema(value => (value === undefined ? undefined : this.read(value)));
  }
  nullable() {
    return new Schema(value => (value === null ? null : this.read(value)));
  }
  refine(isRight) {
    return new Schema(value => {
      const own = this.read(value);
      return isRight(own) ? own : fail('a value that the schema allows');
    });
  }
}

export class ZodError extends Error {}
const fail = expected => {
  throw new ZodError(`expected ${expected}`);
};
const make = (expected, isRight) => new Schema(value => (isRight(value) ? value : fail(expected)));
const literal = own => make(String(own), value => value === own);

export const z = {
  any: () => new Schema(value => value),
  string: () => make('a string', value => typeof value === 'string'),
  boolean: () => make('a boolean', value => typeof value === 'boolean'),
  literal,
  enum: names => make(names.join(' or '), value => names.includes(value)),
  nativeEnum: names => make('an enum', value => Object.values(names).includes(value)),
  nullable: schema => schema.nullable(),
  lazy: get => new Schema(value => get().read(value)),
  array: schema =>
    new Schema(value =>
      Array.isArray(value) ? value.map(own => schema.read(own)) : fail('an array'),
    ),
  map: (keys, values) =>
    new Schema(value =>
      value instanceof Map
        ? new Map([...value].map(([key, own]) => [keys.read(key), values.read(own)]))
        : fail('a map'),
    ),
  record: (keys, values) =>
    new Schema(value =>
      typeof value === 'object' && value !== null
        ? Object.fromEntries(
            Object.entries(value).map(([key, own]) => [keys.read(key), values.read(own)]),
          )
        : fail('a record'),
    ),
  union: schemas =>
    new Schema(value => {
      for (const schema of schemas) {
        const result = schema.safeParse(value);
        if (result.success) return result.data;
      }
      return fail('one of a union');
    }),
  object: shape => {
    const schema = new Schema(value => {
      if (typeof value !== 'object' || value === null) return fail('an object');
      const own = {};
      for (const key of Object.keys(shape)) {
        const read = shape[key].read(value[key]);
        if (read !== undefined || key in value) own[key] = read;
      }
      return own;
    });
    schema.shape = shape;
    return schema;
  },
};
