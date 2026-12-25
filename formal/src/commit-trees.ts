/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** Trees with short names, for checks that go through all small trees. */

export interface TreeNode {
  readonly type: string;
  readonly children: ReadonlyArray<TreeNode>;
}

/** Reads `p(a1)b`: each letter or digit is a node, and its children are in the parentheses. */
export const parseTree = (tree: string): ReadonlyArray<TreeNode> => {
  let index = 0;
  const readList = (): Array<TreeNode> => {
    const nodes: Array<TreeNode> = [];
    while (index < tree.length && tree[index] !== ')') {
      const type = tree[index++];
      let children: Array<TreeNode> = [];
      if (tree[index] === '(') {
        index++;
        children = readList();
        index++;
      }
      nodes.push({type, children});
    }
    return nodes;
  };
  return readList();
};
