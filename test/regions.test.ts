import { describe, expect, it } from "vitest";
import { decodeRegions, encodeRegions, fullRev, packRegions, unpackRegions, valuesRev, type RegionEntry } from "../src/regions";
import { normaliseValues } from "../src/fill";

const entry = (id: string, fill: number): RegionEntry => ({
  componentId: id,
  valuesRev: "aaaa",
  fullRev: "bbbb",
  width: 3,
  height: 2,
  data: new Uint8Array(6).fill(fill),
});

describe("regions blob", () => {
  it("round-trips entries", () => {
    const out = decodeRegions(encodeRegions([entry("c1", 7), entry("component-é", 200)]));
    expect(out?.map((e) => [e.componentId, e.valuesRev, e.fullRev, e.width, e.height, Array.from(e.data)])).toEqual([
      ["c1", "aaaa", "bbbb", 3, 2, [7, 7, 7, 7, 7, 7]],
      ["component-é", "aaaa", "bbbb", 3, 2, [200, 200, 200, 200, 200, 200]],
    ]);
  });

  it("rejects an unknown version, a truncated blob and nonsense", () => {
    const bytes = encodeRegions([entry("c1", 1)]);
    const future = bytes.slice();
    future[0] = 99;
    expect(decodeRegions(future)).toBeNull();
    expect(decodeRegions(bytes.slice(0, bytes.length - 2))).toBeNull();
    expect(decodeRegions(new Uint8Array([1]))).toBeNull();
    expect(decodeRegions(new Uint8Array(0))).toBeNull();
  });
});

describe("packed regions blob", () => {
  const halfMask = (id: string, width: number, height: number): RegionEntry => {
    const data = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) data.fill(255, y * width, y * width + (width >> 1));
    return { componentId: id, valuesRev: "aaaa", fullRev: "bbbb", width, height, data };
  };

  it("stores a two-level 2048-px mask in a small fraction of its pixel count", async () => {
    const big = halfMask("c1", 2048, 1366);
    const packed = await packRegions([big]);
    expect(packed.length).toBeLessThan(big.data.length / 50);
    const out = await unpackRegions(packed);
    expect(out).toHaveLength(1);
    expect(out?.[0].componentId).toBe("c1");
    expect([out?.[0].width, out?.[0].height]).toEqual([2048, 1366]);
    expect(out?.[0].data.length).toBe(big.data.length);
    expect(out?.[0].data.every((value, i) => value === big.data[i])).toBe(true);
  });

  it("round-trips several entries", async () => {
    const out = await unpackRegions(await packRegions([entry("c1", 7), halfMask("c2", 40, 30)]));
    expect(out?.map((e) => e.componentId)).toEqual(["c1", "c2"]);
    expect(Array.from(out?.[0].data ?? [])).toEqual([7, 7, 7, 7, 7, 7]);
    expect(out?.[1].data).toEqual(halfMask("c2", 40, 30).data);
  });

  it("still reads a blob saved uncompressed by 1.0", async () => {
    const out = await unpackRegions(encodeRegions([entry("c1", 9)]));
    expect(Array.from(out?.[0].data ?? [])).toEqual([9, 9, 9, 9, 9, 9]);
  });

  it("answers null for a truncated, corrupt or unknown packed blob", async () => {
    const packed = await packRegions([halfMask("c1", 64, 64)]);
    expect(await unpackRegions(packed.slice(0, packed.length - 4))).toBeNull();
    const corrupt = packed.slice();
    corrupt.fill(0x5a, 1, 9);
    expect(await unpackRegions(corrupt)).toBeNull();
    const future = packed.slice();
    future[0] = 99;
    expect(await unpackRegions(future)).toBeNull();
    expect(await unpackRegions(new Uint8Array(0))).toBeNull();
  });
});

describe("revs", () => {
  const v = normaliseValues({ seeds: [{ u: 0.1, v: 0.2 }], tolerance: 20 });
  it("is stable and sensitive to values and input key", () => {
    expect(valuesRev(v)).toBe(valuesRev(normaliseValues({ seeds: [{ u: 0.1, v: 0.2 }], tolerance: 20 })));
    expect(valuesRev(v)).not.toBe(valuesRev({ ...v, tolerance: 21 }));
    expect(fullRev(v, "k1")).not.toBe(fullRev(v, "k2"));
    expect(fullRev(v, "k1")).not.toBe(valuesRev(v));
  });
});
