/** Font families that ship with the engine. All are under the SIL Open Font License. */
export const BUNDLED_FONTS = ["Inter", "Anton", "Instrument Serif", "JetBrains Mono"] as const;

export type BundledFont = (typeof BUNDLED_FONTS)[number];

/** The file each of them is in. Whoever has the files keeps them in one folder under these names. */
export const FONT_FILES: Readonly<Record<BundledFont, string>> = {
  "Inter": "Inter-Variable.ttf",
  "Anton": "Anton-Regular.ttf",
  "Instrument Serif": "InstrumentSerif-Regular.ttf",
  "JetBrains Mono": "JetBrainsMono-Variable.ttf",
};
