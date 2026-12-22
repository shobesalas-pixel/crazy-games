/**
 * Crazy Games — 100% Free Offline Virtual Coins Shop (Zero real money!).
 * Unlock Avatar Frames, Profile Titles, and Extra Board/Card Skins using coins earned from matches.
 */

export const SHOP_ITEMS = [
  // Avatar Frames
  { id: 'frame_gold', kind: 'frame', label: 'Royal Gold Ring', icon: '👑', price: 0, css: '2px solid #f59e0b' },
  { id: 'frame_neon', kind: 'frame', label: 'Cyber Halo', icon: '⚡', price: 60, css: '3px solid #22d3ee', glow: '#22d3ee' },
  { id: 'frame_fire', kind: 'frame', label: 'Inferno Crown', icon: '🔥', price: 120, css: '3px solid #f97316', glow: '#ef4444' },
  { id: 'frame_diamond', kind: 'frame', label: 'Diamond Aura', icon: '💎', price: 200, css: '3px solid #a78bfa', glow: '#c084fc' },

  // Titles
  { id: 'title_none', kind: 'title', label: 'No Title', icon: '🎮', price: 0, text: '' },
  { id: 'title_tambay', kind: 'title', label: 'Barkada Legend', icon: '🍻', price: 50, text: 'Barkada Legend' },
  { id: 'title_matinik', kind: 'title', label: 'Diskarte Master', icon: '🧠', price: 90, text: 'Diskarte Master' },
  { id: 'title_hari', kind: 'title', label: 'Hari ng Mesa', icon: '👑', price: 160, text: 'Hari ng Mesa' },

  // Bonus Board Skins
  { id: 'board_emerald', kind: 'board_skin', skinId: 'emerald_felt', label: 'Emerald Felt Board', icon: '🟢', price: 80 },
  { id: 'board_sakura', kind: 'board_skin', skinId: 'sakura', label: 'Sakura Rose Board', icon: '🌸', price: 110 },

  // Bonus Card Backs
  { id: 'card_galaxy', kind: 'card_back', skinId: 'galaxy', label: 'Galaxy Card Back', icon: '🌌', price: 75 },
  { id: 'card_goldfoil', kind: 'card_back', skinId: 'gold_foil', label: 'Gold Foil Back', icon: '✨', price: 140 },
];

export function getShopItem(id) {
  return SHOP_ITEMS.find((i) => i.id === id) || null;
}

export function isItemUnlocked(profile, itemId) {
  const item = getShopItem(itemId);
  if (!item) return false;
  if (item.price === 0) return true;
  return Boolean(profile?.unlockedItems?.includes(itemId));
}

export function buyShopItem(profile, itemId) {
  const item = getShopItem(itemId);
  if (!item) return { ok: false, error: 'Item not found.' };
  if (isItemUnlocked(profile, itemId)) return { ok: true, profile, alreadyOwned: true };
  const coins = profile.coins || 0;
  if (coins < item.price) {
    return { ok: false, error: `Need ${item.price - coins} more coins! Play matches to earn coins.` };
  }
  const next = structuredClone(profile);
  next.coins = coins - item.price;
  next.unlockedItems = Array.isArray(next.unlockedItems) ? next.unlockedItems : [];
  next.unlockedItems.push(itemId);
  return { ok: true, profile: next, item };
}

export function getFrameStyle(frameId) {
  const item = getShopItem(frameId);
  if (!item || item.kind !== 'frame') return '';
  return `border:${item.css};${item.glow ? `box-shadow:0 0 12px ${item.glow};` : ''}`;
}
