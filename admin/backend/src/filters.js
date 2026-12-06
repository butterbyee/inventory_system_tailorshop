import { z } from 'zod';

export function filterInventory(items, { q, category, status, supplier } = {}) {
  const search = typeof q === 'string' ? q.trim().toLowerCase() : '';
  return items.filter(item =>
    (!search || [item.name, item.sku, item.color, item.location, item.supplierName].join(' ').toLowerCase().includes(search)) &&
    (!category || item.category === category) &&
    (!status || (status === 'attention' ? item.status !== 'In stock' : item.status === status)) &&
    (!supplier || (supplier === 'unassigned' ? item.supplierId === null : String(item.supplierId) === supplier))
  );
}

const optionalDate = z.union([z.iso.date(), z.literal('')]).default('');
export const movementFiltersSchema = z.object({
  q: z.string().trim().max(200).default(''),
  type: z.enum(['', 'opening', 'receive', 'issue', 'adjust']).default(''),
  item: z.union([z.literal(''), z.string().regex(/^[1-9]\d*$/).max(16)]).default(''),
  from: optionalDate, to: optionalDate,
}).refine(value => !value.from || !value.to || value.from <= value.to, {
  path: ['to'], message: 'Choose an end date on or after the start date.',
});

export function filterMovements(rows, { q = '', type = '', from = '', to = '', item = '' } = {}) {
  // Date inputs represent full calendar days in the shop's Philippine time zone.
  const start = from ? Date.parse(`${from}T00:00:00+08:00`) : -Infinity;
  const end = to ? Date.parse(`${to}T23:59:59.999+08:00`) : Infinity;
  const search = q.trim().toLowerCase();
  return rows.filter(row => {
    const timestamp = Date.parse(row.createdAt);
    return (!search || [row.itemName, row.sku, row.reference, row.reason].join(' ').toLowerCase().includes(search)) &&
      (!type || row.type === type) && (!item || String(row.itemId) === item) && timestamp >= start && timestamp <= end;
  });
}
