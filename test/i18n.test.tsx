// Fuzzy Select in the interface's language (Safelight 3.2.11, #326). Its
// controls read their text through api.i18n, keyed by the English, and what it
// registers (its label in Masking) Safelight translates under the same key.
// Every locale file translates every key the extension shows.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { MaskComponentControlsProps } from "../src/safelight";
import { React } from "../src/rt";
import { activate, deactivate } from "../src/index";
import manifest from "../safelight.json";
import { fakeRig, paramsWith } from "./support/fake-api";

const LOCALES = join(dirname(fileURLToPath(import.meta.url)), "..", "locales");
const locale = (code: string): Record<string, string> =>
  JSON.parse(readFileSync(join(LOCALES, `${code}.json`), "utf8"));
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

afterEach(() => {
  cleanup();
  deactivate();
});

/** The controls of the kind `rig` registered, drawn for `values`. */
function renderControls(rig: ReturnType<typeof fakeRig>, values: Record<string, unknown>) {
  const kind = rig.kinds.get("fuzzy");
  if (!kind) throw new Error("fuzzy kind not registered");
  const Controls = kind.Controls as React.ComponentType<MaskComponentControlsProps>;
  return render(<Controls values={values} setValues={() => {}} commit={() => {}} />);
}

/** Every key Fuzzy Select shows: its name, its kind's label, and what its
 *  controls ask for with no points and with some. */
function shownKeys(): Set<string> {
  const rig = fakeRig();
  activate(rig.api);
  const keys = new Set<string>([manifest.name, ...[...rig.kinds.values()].map((k) => k.label)]);
  renderControls(rig, {});
  cleanup();
  renderControls(rig, { seeds: [{ u: 0.5, v: 0.5 }] });
  for (const k of rig.asked) keys.add(k);
  return keys;
}

describe("Fuzzy Select in other languages", () => {
  it("declares the languages it ships, and needs the Safelight that reads them", () => {
    const files = readdirSync(LOCALES).map((f) => f.replace(/\.json$/, "")).sort();
    expect([...manifest.languages.available].sort()).toEqual(files);
    expect(manifest.minAppVersion).toBe("3.2.11");
  });

  it("translates every key it shows, in every language, with the same placeholders", () => {
    const keys = [...shownKeys()].sort();
    for (const code of manifest.languages.available) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
      for (const k of keys) expect(placeholders(table[k]), `${code} ${k}`).toEqual(placeholders(k));
    }
  });

  it("labels its controls in the language in use, and keeps Undo's step names in English", () => {
    const fr = locale("fr");
    const rig = fakeRig(paramsWith(), "p1", { language: "fr", messages: fr });
    activate(rig.api);
    const view = renderControls(rig, {});
    const sliders = rig.sliders(view.container);
    expect(sliders.map((s) => s.label)).toEqual([fr.Tolerance, fr.Feather]);
    expect(sliders[1].title).toBe(fr["Softens the edge of the selection"]);
    expect(view.getByRole("button").textContent).toBe(fr["Clear points"]);
    expect(rig.kinds.get("fuzzy")?.commitLabel).toBe("Fuzzy Select Point");
  });
});
