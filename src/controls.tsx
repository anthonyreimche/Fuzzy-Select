import type { MaskComponentControlsProps } from "./safelight";
import { React, api } from "./rt";
import { DEFAULT_FEATHER, DEFAULT_TOLERANCE, normaliseValues } from "./fill";

export function FuzzyControls({ values, setValues, commit }: MaskComponentControlsProps) {
  const { Slider } = api.components;
  const { Button, Stack } = api.ui;
  const { tolerance, feather, seeds } = normaliseValues(values);
  const t = api.i18n.useT();
  return (
    <Stack gap={6}>
      <Stack gap={2}>
        <Slider
          title={t("How different a colour can be from the clicked point and still be selected")}
          label={t("Tolerance")}
          value={tolerance}
          min={0}
          max={100}
          step={1}
          defaultValue={DEFAULT_TOLERANCE}
          onChange={(v) => setValues({ tolerance: v })}
          onCommit={() => commit("Fuzzy Select Tolerance")}
        />
        <Slider
          title={t("Softens the edge of the selection")}
          label={t("Feather")}
          value={feather}
          min={0}
          max={100}
          step={1}
          defaultValue={DEFAULT_FEATHER}
          onChange={(v) => setValues({ feather: v })}
          onCommit={() => commit("Fuzzy Select Feather")}
        />
      </Stack>
      <Button
        size="sm"
        disabled={seeds.length === 0}
        title={t("Remove every clicked point from this component")}
        onClick={() => {
          setValues({ seeds: [] });
          commit("Clear Fuzzy Select Points");
        }}
      >
        {t("Clear points")}
      </Button>
    </Stack>
  );
}
