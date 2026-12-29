import { describe, expect, it } from 'vitest';
import { toCsv } from './csv';

describe('toCsv', () => {
  it('keeps negative amounts as numbers', () => {
    expect(toCsv(['Net'], [['-1250.00'], ['-1+1']])).toBe('"Net"\r\n"-1250.00"\r\n"\'-1+1"');
  });

  it('quotes cells and disarms spreadsheet formulas', () => {
    expect(
      toCsv(
        ['Email', 'Note'],
        [
          ['=cmd@x.com', 'said "hi"'],
          [null as never, 3 as never],
        ],
      ),
    ).toBe('"Email","Note"\r\n"\'=cmd@x.com","said ""hi"""\r\n"","3"');
  });
});
