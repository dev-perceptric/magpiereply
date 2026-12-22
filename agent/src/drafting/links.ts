// What happens to the other policies when one is removed. The Guidance page does the same when a person deletes one.

type Link = { kind: string; target: string };
export type LinkedItem = { id: string } & Record<string, unknown>;

const linksOf = (item: LinkedItem) => (item.links as Link[] | undefined) ?? [];

// True when a policy applies only together with policies that are gone. With no When or observations of its own it
// would start applying in every chat.
export function appliesOnlyWith(item: LinkedItem, isGone: (id: string) => boolean): boolean {
  const needs = linksOf(item).filter(link => link.kind === 'needs');
  return (
    item.enabled !== false &&
    needs.length > 0 &&
    needs.every(link => isGone(link.target)) &&
    !String(item.when ?? '').trim() &&
    ((item.observation_ids as string[] | undefined) ?? []).length === 0
  );
}

// Takes off links to policies that are gone, and turns off the policies that applied only with them.
export function settleItem(item: LinkedItem, isGone: (id: string) => boolean): LinkedItem {
  const links = linksOf(item).filter(link => !isGone(link.target));
  if (links.length === linksOf(item).length) return item;
  return { ...item, links, ...(appliesOnlyWith(item, isGone) && { enabled: false }) };
}

export function settleLinks(items: LinkedItem[]): LinkedItem[] {
  const ids = new Set(items.map(item => item.id));
  return items.map(item => settleItem(item, id => !ids.has(id)));
}
