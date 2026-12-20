/** Font families that ship with the engine. All are under the SIL Open Font License. */
export const BUNDLED_FONTS = ["Inter", "Anton", "Instrument Serif", "JetBrains Mono"] as const;

export type BundledFont = (typeof BUNDLED_FONTS)[number];
