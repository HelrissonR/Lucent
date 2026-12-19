import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import vm from "node:vm";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const requested = [];
function moduleAt(path) {
  const exports = {};
  const code = ts.transpileModule(read(path), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  vm.runInNewContext(code, { exports, require: name => {
    requested.push(name);
    return moduleAt("src/i18n/" + name + ".ts");
  } });
  return exports;
}
const { LANGUAGES, TRANSLATIONS, loadDictionary } = moduleAt("src/i18n/translations.ts");
assert.deepEqual(requested, ["./locales/pt"]);
assert.equal(TRANSLATIONS.pt["widget.board.name"], "Contêineres");
for (const { id } of LANGUAGES) {
  const [first, second] = await Promise.all([loadDictionary(id), loadDictionary(id)]);
  assert.equal(first, second);
  assert.equal(first, TRANSLATIONS[id]);
  assert.equal(Object.keys(first).length, Object.keys(TRANSLATIONS.en).length);
}
assert.equal(requested.length, LANGUAGES.length - 2);
const native = read("src-tauri/src/lib.rs");
assert.ok(native.includes("START.call_once"));
assert.ok(native.indexOf("worker.join()") < native.indexOf("window_manager::layout_windows(&handle)"));
const commands = read("src-tauri/src/commands.rs");
assert.match(commands, /mark_overlay_ready\(&h, &label\);[^}]+crate::start_background\(&h\)/);
assert.ok(commands.indexOf("mark_overlay_ready(&h, &label)") < commands.indexOf("taskbar::apply(TaskbarMode::parse(&mode))"));
assert.match(read("src/components/DockContainer.tsx"), /layout && settings\) \{[^}]*ipc.overlayReady/);
console.log("Startup dictionary loading, guardian and dock readiness checks passed");
