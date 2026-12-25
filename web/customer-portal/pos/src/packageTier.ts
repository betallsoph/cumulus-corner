/** Package card background per tier. Unknown tiers: no extra class; card keeps roomio-card white. */
export const PACKAGE_TIER_BG_CLASS = {
  1: "bg-yellow-100",
  2: "bg-pink-100",
  3: "bg-green-100",
  4: "bg-violet-100",
  5: "bg-orange-100",
} as const;

export type PackageTier = keyof typeof PACKAGE_TIER_BG_CLASS;

/** Colors and number of people in the drawn prints, until the shop has sample photos. */
const PACKAGE_ART = {
  1: { people: 2, sky: "fill-sky-200", hill: "fill-lime-300", shirts: ["fill-yellow-300", "fill-white"] },
  2: { people: 2, sky: "fill-sky-200", hill: "fill-lime-300", shirts: ["fill-pink-300", "fill-blue-300"] },
  3: { people: 4, sky: "fill-sky-200", hill: "fill-lime-300", shirts: ["fill-green-300", "fill-yellow-300", "fill-pink-300", "fill-blue-300"] },
  4: { people: 3, sky: "fill-indigo-400", hill: "fill-violet-500", shirts: ["fill-violet-300", "fill-yellow-300", "fill-pink-300"] },
  5: { people: 3, sky: "fill-orange-200", hill: "fill-lime-300", shirts: ["fill-orange-300", "fill-blue-300", "fill-yellow-300"] },
} as const;

export function packageArt(tier: number): (typeof PACKAGE_ART)[PackageTier] {
  return tier in PACKAGE_ART ? PACKAGE_ART[tier as PackageTier] : PACKAGE_ART[1];
}

export function packageTierBgClass(tier: number): (typeof PACKAGE_TIER_BG_CLASS)[PackageTier] | null {
  if (tier in PACKAGE_TIER_BG_CLASS) {
    return PACKAGE_TIER_BG_CLASS[tier as PackageTier];
  }
  return null;
}
