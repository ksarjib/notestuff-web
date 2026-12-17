// Lightweight regression checks that run without a browser.
// Run: node tests/regression.mjs
import { readFileSync } from "fs";

const page = readFileSync(new URL("../components/Workspace.tsx", import.meta.url), "utf8");
const canvas = readFileSync(new URL("../components/Canvas.tsx", import.meta.url), "utf8");

const checks = [
  ["editable note name", page.includes('aria-label="Note name"')],
  ["three spaces", page.includes('"notes"') && page.includes('"myday"') && page.includes('"social"')],
  ["no phone chrome", !page.includes("9:41") && !page.includes("🔋")],
  ["independent postcard designs", page.includes("<Studio") && page.includes("setPostcardTemplate(patch.template)")],
  ["share confirmation", page.includes("Share to Social?")],
  ["past days", page.includes("Past days")],
  ["select is default tool", canvas.includes('useState<Tool>("select"')],
  ["context menu", canvas.includes("Bring to front") || canvas.includes("bringToFront") || canvas.includes("Bring to Front")],
  ["undo/redo", canvas.includes("const undo") && canvas.includes("const redo")],
  ["share access", canvas.includes("Read-only") && canvas.includes("Can edit")],
  ["realtime chat", canvas.includes("useNoteChat")],
  ["auto-save", canvas.includes("useCanvasSync(") && canvas.includes("sync.current")],
];

let failed = 0;
for (const [name, ok] of checks) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) failed++;
}
console.log(`\n${checks.length - failed}/${checks.length} passed`);
process.exit(failed ? 1 : 0);
