/** Pure category-tree helpers (ordering, depth, cycle prevention). */

type Node = { id: string; parentId: string | null; position: number; name: string };

/** Depth-first order (by position, then name) with each node's depth. */
export function flattenTree<T extends Node>(nodes: T[]): (T & { depth: number })[] {
  const byParent = new Map<string | null, T[]>();
  for (const node of nodes) {
    byParent.set(node.parentId, [...(byParent.get(node.parentId) ?? []), node]);
  }
  const result: (T & { depth: number })[] = [];
  const visit = (parentId: string | null, depth: number) => {
    const children = (byParent.get(parentId) ?? []).sort(
      (a, b) => a.position - b.position || a.name.localeCompare(b.name),
    );
    for (const child of children) {
      result.push({ ...child, depth });
      visit(child.id, depth + 1);
    }
  };
  visit(null, 0);
  return result;
}

/** Ids of every category below `id`. */
export function descendantIds(nodes: Pick<Node, 'id' | 'parentId'>[], id: string): Set<string> {
  const result = new Set<string>();
  const queue = [id];
  while (queue.length) {
    const parent = queue.pop()!;
    for (const node of nodes) {
      if (node.parentId === parent && !result.has(node.id)) {
        result.add(node.id);
        queue.push(node.id);
      }
    }
  }
  return result;
}

/** True when moving `id` under `parentId` would create a loop. */
export function createsCycle(
  nodes: Pick<Node, 'id' | 'parentId'>[],
  id: string,
  parentId: string | null,
): boolean {
  return parentId !== null && (parentId === id || descendantIds(nodes, id).has(parentId));
}
