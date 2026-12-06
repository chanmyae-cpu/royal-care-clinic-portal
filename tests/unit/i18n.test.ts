import { describe, expect, it } from "vitest";
import enMessages from "../../messages/en.json";
import myMessages from "../../messages/my.json";

function flattenKeys(obj: Record<string, unknown>, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") {
      out[path] = v;
    } else if (v && typeof v === "object") {
      Object.assign(out, flattenKeys(v as Record<string, unknown>, path));
    }
  }
  return out;
}

// Zawgyi-specific codepoints (U+1060..U+1097 and U+1031 followed immediately by consonant U+1000..U+1021)
const ZAWGYI_SPECIFIC_PATTERN = /[\u1060-\u1097]|^\u1031[\u1000-\u1021]|\s\u1031[\u1000-\u1021]/;

describe("Bilingual EN / Myanmar Unicode translation parity", () => {
  const enFlat = flattenKeys(enMessages);
  const myFlat = flattenKeys(myMessages);

  it("has identical translation keys between en.json and my.json", () => {
    expect(Object.keys(myFlat).sort()).toEqual(Object.keys(enFlat).sort());
  });

  it("contains non-empty Myanmar Unicode strings with zero Zawgyi sequences", () => {
    for (const [key, val] of Object.entries(myFlat)) {
      expect(val.trim().length, `Empty Myanmar translation for ${key}`).toBeGreaterThan(0);
      expect(
        ZAWGYI_SPECIFIC_PATTERN.test(val),
        `Zawgyi pattern detected in ${key}: ${val}`
      ).toBe(false);
    }
  });
});
