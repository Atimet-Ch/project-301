import settings from '../../config/shaft.json' with {type: 'json'};

export const gearParts = settings.parts;

export function rollGearPart(rng = Math.random) {
  if (rng() >= settings.dropChance) return null;
  const totalWeight = gearParts.reduce((total, part) => total + part.weight, 0);
  let roll = rng() * totalWeight;
  for (const part of gearParts) {
    roll -= part.weight;
    if (roll < 0) return part;
  }
  return gearParts.at(-1);
}
