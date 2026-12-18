import { describe, expect, it } from 'vitest';
import { crc32, createZip } from './zip';

/** Reads a stored (uncompressed) ZIP the way an unzip tool does: from the central directory. */
function readZip(zip: Uint8Array) {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const decoder = new TextDecoder();
  const end = zip.length - 22;
  expect(view.getUint32(end, true)).toBe(0x06054b50);
  const count = view.getUint16(end + 10, true);
  const centralSize = view.getUint32(end + 12, true);
  let offset = view.getUint32(end + 16, true);
  expect(offset + centralSize).toBe(end);

  const files: { name: string; text: string; crc: number; flags: number; method: number }[] = [];
  for (let index = 0; index < count; index++) {
    expect(view.getUint32(offset, true)).toBe(0x02014b50);
    const flags = view.getUint16(offset + 8, true);
    const method = view.getUint16(offset + 10, true);
    const crc = view.getUint32(offset + 16, true);
    const size = view.getUint32(offset + 20, true);
    const nameLength = view.getUint16(offset + 28, true);
    const local = view.getUint32(offset + 42, true);
    const name = decoder.decode(zip.subarray(offset + 46, offset + 46 + nameLength));

    expect(view.getUint32(local, true)).toBe(0x04034b50);
    const localNameLength = view.getUint16(local + 26, true);
    const extraLength = view.getUint16(local + 28, true);
    const dataStart = local + 30 + localNameLength + extraLength;
    const data = zip.subarray(dataStart, dataStart + size);
    expect(crc32(data)).toBe(crc);

    files.push({ name, text: decoder.decode(data), crc, flags, method });
    offset += 46 + nameLength;
  }
  return files;
}

describe('crc32', () => {
  it('matches the standard check value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });
});

describe('createZip', () => {
  it('stores each file so it can be read back', () => {
    const zip = createZip(
      [
        { name: 'food_log.csv', content: 'id,date\r\n1,2026-12-18\r\n' },
        { name: 'café.csv', content: 'naïve' },
        { name: 'empty.csv', content: new Uint8Array() },
      ],
      new Date(2026, 11, 18, 14, 30, 10),
    );
    const files = readZip(zip);
    expect(files.map((file) => [file.name, file.text])).toEqual([
      ['food_log.csv', 'id,date\r\n1,2026-12-18\r\n'],
      ['café.csv', 'naïve'],
      ['empty.csv', ''],
    ]);
    expect(files.every((file) => file.method === 0 && file.flags === 0x0800)).toBe(true);
  });

  it('records the modified time in DOS format', () => {
    const zip = createZip([{ name: 'a.txt', content: 'a' }], new Date(2026, 11, 18, 14, 30, 10));
    const view = new DataView(zip.buffer);
    const time = view.getUint16(10, true);
    const date = view.getUint16(12, true);
    expect([time >> 11, (time >> 5) & 63, (time & 31) * 2]).toEqual([14, 30, 10]);
    expect([(date >> 9) + 1980, (date >> 5) & 15, date & 31]).toEqual([2026, 12, 18]);
  });

  it('writes a valid empty archive', () => {
    expect(readZip(createZip([]))).toEqual([]);
  });
});
