// The engine's Worker with an encoder that can be watched and made to fail, for the export's
// browser tests. The stand-ins come first: what they replace is replaced before the real Worker
// is loaded.
import "./export-stubs.ts";
import "../src/worker.ts";
