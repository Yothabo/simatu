import type { InventoryItem } from '../types';

function csvCell(value: string | number): string {
  const text = String(value);
  return '"' + text.replace(/"/g, '""') + '"';
}

export function exportInventoryCsv(items: InventoryItem[]): void {
  const rows: (string | number)[][] = [
    ['SIMATU MARKETPLACE INVENTORY EXPORT'],
    ['Scope', 'Central marketplace'],
    [
      'Generated at',
      new Date().toLocaleString('en-ZA', { timeZone: 'Africa/Johannesburg' }),
    ],
    [],
    [
      'Product',
      'Variant',
      'SKU',
      'On hand',
      'Reserved',
      'Available',
      'Supplier cost',
      'Stock initialized',
    ],
    ...items.map((item) => [
      item.product_name,
      item.variant_name ?? '',
      item.sku ?? '',
      Number(item.on_hand_quantity),
      Number(item.reserved_quantity),
      Number(item.available_quantity),
      item.supplier_cost == null ? '' : Number(item.supplier_cost),
      item.is_initialized ? 'Yes' : 'No',
    ]),
  ];

  const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const date = new Date().toISOString().slice(0, 10);

  link.href = url;
  link.download = `simatu-marketplace-inventory-${date}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
