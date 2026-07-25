/**
 * Calculates the total price for an order given its line items and the
 * live menu prices (never trust a price sent from the client).
 *
 * @param {Array<{menu_item_id: string, quantity: number}>} items
 * @param {Array<{id: string, price: number}>} menuItems - fetched from DB
 * @param {number} taxPercentage - e.g. 7.5 for 7.5%
 * @returns {{ subtotal: number, tax: number, total: number, lineItems: Array }}
 */
function calculateTotal(items, menuItems, taxPercentage = 0) {
  const priceMap = new Map(menuItems.map((m) => [m.id, Number(m.price)]));

  const lineItems = items.map((item) => {
    const unitPrice = priceMap.get(item.menu_item_id);
    if (unitPrice === undefined) {
      throw new Error(`Menu item ${item.menu_item_id} not found or unavailable`);
    }
    const lineTotal = round2(unitPrice * item.quantity);
    return {
      menu_item_id: item.menu_item_id,
      quantity: item.quantity,
      price: unitPrice,
      notes: item.notes || null,
      lineTotal,
    };
  });

  const subtotal = round2(lineItems.reduce((sum, li) => sum + li.lineTotal, 0));
  const tax = round2(subtotal * (taxPercentage / 100));
  const total = round2(subtotal + tax);

  return { subtotal, tax, total, lineItems };
}

function round2(num) {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

module.exports = { calculateTotal };