export type ItemDef = { name: string; key?: boolean };
/** 'seed' is stored as RpgState.seeds so battles and real-world rewards share one counter. */
export const ITEMS: Record<string, ItemDef> = {
  seed: { name: 'Seed pack' },
  nectar: { name: 'Nectar' },
  pouch: { name: "Sol's pouch", key: true },
  lilyseed: { name: 'Lily seeds', key: true },
  nurserykey: { name: 'Nursery key', key: true },
  crate: { name: 'Everbloom crate tag', key: true },
  seed_bluebonnet: { name: 'Bluebonnet seed', key: true },
  seed_redbud: { name: 'Redbud seed', key: true },
  seed_buroak: { name: 'Bur Oak seed', key: true },
  seed_liveoak: { name: 'Live Oak seed', key: true },
};
export const itemName = (id: string) => ITEMS[id]?.name ?? id;
export const SHOP_PRICE = { seed: 25, nectar: 60 } as const;
