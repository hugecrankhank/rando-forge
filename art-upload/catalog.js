export const prefix = 'packs/rando-forge/item-art/v3/';
export const games = {
  z1: 'Zelda I', z2: 'Zelda II', m1: 'Metroid (NES)',
  alttp: 'A Link to the Past', sm: 'Super Metroid'
};
export const tiers = ['Sprite', 'High quality', 'HD'];
export const maxBytes = 4 * 1024 * 1024;

export function pickupPath(game, tier, filename) {
  if (!Object.hasOwn(games, game) || !tiers.includes(tier) ||
      !/^[a-z0-9][a-z0-9_-]{0,95}\.png$/.test(filename)) return null;
  return [game, 'pickup', tier, filename].join('/');
}
