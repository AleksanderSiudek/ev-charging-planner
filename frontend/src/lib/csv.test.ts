import { afterEach, describe, expect, it, vi } from 'vitest';
import { reservation } from '../test/fixtures';
import { downloadCsv, toCsv } from './csv';

describe('toCsv', () => {
  it('writes a header and one line per reservation, with the duration in hours', () => {
    const csv = toCsv([
      reservation(7, '2024-01-15T14:00:00Z', '2024-01-15T16:30:00Z', { chargerName: 'Charger A1', driverName: 'Alex' }),
    ]);

    expect(csv.split('\r\n')).toEqual([
      'id,charger,start,end,hours,driver',
      '7,Charger A1,2024-01-15T14:00:00Z,2024-01-15T16:30:00Z,2.5,Alex',
    ]);
  });

  it('only has the header when there are no reservations', () => {
    expect(toCsv([])).toBe('id,charger,start,end,hours,driver');
  });

  it('quotes cells containing commas, quotes or line breaks', () => {
    const csv = toCsv([
      reservation(1, '2024-01-15T14:00:00Z', '2024-01-15T15:00:00Z', { driverName: 'Smith, "Al"\nJr' }),
    ]);

    expect(csv).toContain('"Smith, ""Al""\nJr"');
  });

  it('neutralises spreadsheet formulas typed into the driver name', () => {
    const csv = toCsv([
      reservation(1, '2024-01-15T14:00:00Z', '2024-01-15T15:00:00Z', { driverName: '=HYPERLINK("http://evil")' }),
      reservation(2, '2024-01-15T14:00:00Z', '2024-01-15T15:00:00Z', { driverName: '+48 123' }),
    ]);

    expect(csv).not.toMatch(/,=HYPERLINK/);
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(csv).toContain(",'+48 123");
  });

  it('also neutralises a formula that is preceded by spaces', () => {
    const csv = toCsv([
      reservation(1, '2024-01-15T14:00:00Z', '2024-01-15T15:00:00Z', { driverName: '  =1+1' }),
    ]);

    expect(csv).toContain(",'  =1+1");
  });

  it('keeps Polish characters intact', () => {
    expect(toCsv([reservation(1, '2024-01-15T14:00:00Z', '2024-01-15T15:00:00Z', { driverName: 'Zażółć Gęślą' })])).toContain(
      'Zażółć Gęślą',
    );
  });
});

// jsdom's Blob has no arrayBuffer()/text().
function readBytes(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

describe('downloadCsv', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('offers the content as a UTF-8 file with a byte-order mark for Excel', async () => {
    const createObjectURL = vi.fn((_blob: Blob) => 'blob:fake');
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    downloadCsv('reservations.csv', 'a,b');

    const link = click.mock.contexts[0] as HTMLAnchorElement;
    expect(link.download).toBe('reservations.csv');
    expect(link.href).toBe('blob:fake');
    const blob = createObjectURL.mock.calls[0][0] as unknown as Blob;
    expect(blob.type).toContain('text/csv');
    const bytes = new Uint8Array(await readBytes(blob));
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]); // UTF-8 byte-order mark
    expect(new TextDecoder().decode(bytes.slice(3))).toBe('a,b');
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:fake');
  });
});
