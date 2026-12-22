import { createRequire as createRequireOfBundle } from "node:module";
const require = createRequireOfBundle(import.meta.url);

// packages/lang/dist/timeline/fonts.js
var BUNDLED_FONTS = ["Inter", "Anton", "Instrument Serif", "JetBrains Mono"];
var FONT_FILES = {
  "Inter": "Inter-Variable.ttf",
  "Anton": "Anton-Regular.ttf",
  "Instrument Serif": "InstrumentSerif-Regular.ttf",
  "JetBrains Mono": "JetBrainsMono-Variable.ttf"
};

export {
  BUNDLED_FONTS,
  FONT_FILES
};
