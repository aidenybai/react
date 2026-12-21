/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

function makeSchema(defaultVal, shape = null) {
  const schema = {
    _default: defaultVal,
    _shape: shape,
    default(val) {
      return makeSchema(typeof val === 'function' ? val() : val, shape);
    },
    optional() {
      return makeSchema(defaultVal, shape);
    },
    nullable() {
      return makeSchema(defaultVal, shape);
    },
    refine() {
      return schema;
    },
    superRefine() {
      return schema;
    },
    transform() {
      return schema;
    },
    describe() {
      return schema;
    },
    strict() {
      return schema;
    },
    passthrough() {
      return schema;
    },
    catchall() {
      return schema;
    },
    partial() {
      return schema;
    },
    readonly() {
      return schema;
    },
    pipe() {
      return schema;
    },
    or() {
      return schema;
    },
    and() {
      return schema;
    },
    array() {
      return makeSchema([]);
    },
    parse(input) {
      if (shape) {
        const src = input && typeof input === 'object' ? input : {};
        const out = {};
        for (const key of Object.keys(shape)) {
          if (src[key] !== undefined) {
            out[key] = shape[key].parse(src[key]);
          } else {
            out[key] = shape[key]._default;
          }
        }
        return out;
      }
      return input !== undefined ? input : defaultVal;
    },
    safeParse(input) {
      return {success: true, data: schema.parse(input)};
    },
  };
  return schema;
}

export class ZodError extends Error {}

export const z = {
  object: shape => {
    const defaults = {};
    for (const key of Object.keys(shape)) {
      defaults[key] = shape[key]._default;
    }
    return makeSchema(defaults, shape);
  },
  strictObject: shape => z.object(shape),
  nullable: inner => inner ?? makeSchema(null),
  optional: inner => inner ?? makeSchema(undefined),
  record: () => makeSchema({}),
  array: () => makeSchema([]),
  string: () => makeSchema(undefined),
  number: () => makeSchema(undefined),
  boolean: () => makeSchema(undefined),
  literal: val => makeSchema(val),
  enum: () => makeSchema(undefined),
  nativeEnum: () => makeSchema(undefined),
  union: () => makeSchema(undefined),
  discriminatedUnion: () => makeSchema(undefined),
  intersection: () => makeSchema(undefined),
  tuple: () => makeSchema([]),
  any: () => makeSchema(undefined),
  unknown: () => makeSchema(undefined),
  null: () => makeSchema(null),
  undefined: () => makeSchema(undefined),
  void: () => makeSchema(undefined),
  never: () => makeSchema(undefined),
  custom: () => makeSchema(undefined),
  instanceof: () => makeSchema(undefined),
  function: () => makeSchema(undefined),
  lazy: () => makeSchema(undefined),
  map: () => makeSchema(new Map()),
  set: () => makeSchema(new Set()),
  coerce: {
    boolean: () => makeSchema(undefined),
    number: () => makeSchema(undefined),
    string: () => makeSchema(undefined),
  },
};

export function fromZodError(err) {
  return err;
}
