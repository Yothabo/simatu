import { describe, expect, it } from 'vitest';
import { csvCell } from '../../src/features/admin/utils/csv';

describe('admin CSV cell encoding', () => {
  it.each(['=1+1', '+SUM(A1:A2)', '-2+3', '@SUM(A1:A2)', '  =1+1', '\t=1+1', '\uFEFF=1+1'])(
    'neutralizes formula-leading text: %j',
    (value) => {
      expect(csvCell(value)).toBe(`"'${value.replace(/"/g, '""')}"`);
    },
  );

  it('preserves numeric values as numeric CSV cells', () => {
    expect(csvCell(-125)).toBe('"-125"');
    expect(csvCell(12.5)).toBe('"12.5"');
  });

  it('continues escaping embedded quotes', () => {
    expect(csvCell('Customer "A"')).toBe('"Customer ""A"""');
  });
});
