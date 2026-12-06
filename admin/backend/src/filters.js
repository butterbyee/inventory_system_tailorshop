export function filterInventory(items, { q, category, status, supplier } = {}) {
  const search = typeof q === 'string' ? q.trim().toLowerCase() : '';
  return items.filter(item =>
    (!search || [item.name, item.sku, item.color, item.location, item.supplierName].join(' ').toLowerCase().includes(search)) &&
    (!category || item.category === category) &&
    (!status || (status === 'attention' ? item.status !== 'In stock' : item.status === status)) &&
    (!supplier || (supplier === 'unassigned' ? item.supplierId === null : String(item.supplierId) === supplier))
  );
}
