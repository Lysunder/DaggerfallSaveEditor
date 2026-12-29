import { describe, expect, it } from 'vitest';
import { parseSaveJson, stringifySaveJson } from './saveJson';

const indent = (text: string) => text.replace(/\r/g, '').trim();

describe('save JSON', () => {
  it('keeps the container IDs of a player ship', () => {
    // DaggerfallInterior: buildingKey << 30 | position bits. The first building of a location,
    // such as the ship, has key 1 << 24, so its IDs are above 2^53.
    const loadID = ((1n << 24n) << 30n) | (18n << 20n) | (1010n << 10n) | 6n;
    const text = indent(`
{
  "lootContainers": [
    {
      "loadID": ${loadID}
    }
  ]
}`);
    expect(String(JSON.parse(text).lootContainers[0].loadID)).not.toBe(String(loadID)); // the bug
    expect(stringifySaveJson(parseSaveJson(text))).toBe(text);
  });

  it('keeps 64-bit extremes and ticks, and survives being sent between processes', () => {
    const text = '[\n  18446744073709551615,\n  -9223372036854775808,\n  639261171192014862,\n  9007199254740993\n]';
    expect(stringifySaveJson(structuredClone(parseSaveJson(text)))).toBe(text);
  });

  it('leaves every other value as an ordinary JavaScript value', () => {
    const text = '{"uid":33558182,"max":9007199254740991,"w":0.625,"e":1e-7,"big":1.5e20,"s":"18013299226705921","b":true,"n":null}';
    expect(parseSaveJson(text)).toEqual(JSON.parse(text));
  });
});
