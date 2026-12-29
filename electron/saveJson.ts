// Reads and writes DFU's JSON without changing large integers. DFU saves 64-bit IDs (e.g. a loot
// container's loadID), but a JavaScript number is only exact up to 2^53: plain JSON.parse rounds
// larger ones, and DFU then can't match the container and drops its contents.

// Not in TypeScript's lib yet; available in Electron's V8 and Node 22+.
const { rawJSON } = JSON as unknown as { rawJSON: (text: string) => unknown };
type ReviverWithSource = (key: string, value: unknown, context: { source?: string }) => unknown;

const keepLargeIntegers: ReviverWithSource = (_key, value, context) =>
  typeof value === 'number' && !Number.isSafeInteger(value) && context.source !== undefined && /^-?\d+$/.test(context.source)
    ? BigInt(context.source)
    : value;

/** JSON.parse, except that integers too large for a JavaScript number become BigInts. */
export const parseSaveJson = (text: string): any => JSON.parse(text, keepLargeIntegers as (key: string, value: unknown) => unknown);

/** 2-space-indented JSON; BigInts are written as plain integers. */
export const stringifySaveJson = (data: unknown): string =>
  JSON.stringify(data, (_key, value) => (typeof value === 'bigint' ? rawJSON(value.toString()) : value), 2);
