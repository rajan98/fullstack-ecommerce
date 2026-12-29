import { describe, expect, it } from 'vitest';
import { createsCycle, flattenTree } from './category-tree';

const node = (id: string, parentId: string | null, position = 0) => ({
  id,
  parentId,
  position,
  name: id,
});
const nodes = [node('shoes', 'men', 1), node('men', null), node('shirts', 'men'), node('a', null)];

describe('category tree', () => {
  it('orders depth-first by position then name', () => {
    expect(flattenTree(nodes).map((n) => [n.id, n.depth])).toEqual([
      ['a', 0],
      ['men', 0],
      ['shirts', 1],
      ['shoes', 1],
    ]);
  });

  it('refuses to move a category inside itself or its children', () => {
    expect(createsCycle(nodes, 'men', 'men')).toBe(true);
    expect(createsCycle(nodes, 'men', 'shoes')).toBe(true);
    expect(createsCycle(nodes, 'men', 'a')).toBe(false);
    expect(createsCycle(nodes, 'men', null)).toBe(false);
  });
});
