/** Package card background per tier. Unknown tiers: no extra class; card keeps roomio-card white. */
export const PACKAGE_TIER_BG_CLASS = {
  1: "bg-yellow-100",
  2: "bg-pink-100",
  3: "bg-green-100",
  4: "bg-violet-100",
  5: "bg-orange-100",
} as const;

export type PackageTier = keyof typeof PACKAGE_TIER_BG_CLASS;

export function packageTierBgClass(tier: number): (typeof PACKAGE_TIER_BG_CLASS)[PackageTier] | null {
  if (tier in PACKAGE_TIER_BG_CLASS) {
    return PACKAGE_TIER_BG_CLASS[tier as PackageTier];
  }
  return null;
}
