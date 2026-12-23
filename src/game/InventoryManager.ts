/**
 * Modular InventoryManager — foundation ready for Stage 2/3 stocking & pricing.
 */
export interface InventoryItem {
  sku: string;
  name: string;
  category: string;
  qty: number;
  unitCost: number;
  unitPrice: number;
}

export class InventoryManager {
  private items: Map<string, InventoryItem> = new Map();

  constructor() {
    this.seedDefaults();
  }

  private seedDefaults(): void {
    const defaults: InventoryItem[] = [
      { sku: 'DRK-001', name: 'Air Mineral 600ml', category: 'Minuman', qty: 24, unitCost: 2500, unitPrice: 4000 },
      { sku: 'DRK-002', name: 'Teh Botol Melati', category: 'Minuman', qty: 18, unitCost: 3500, unitPrice: 5500 },
      { sku: 'SNK-001', name: 'Biskuit Cokelat', category: 'Camilan', qty: 16, unitCost: 5000, unitPrice: 8000 },
      { sku: 'SNK-002', name: 'Keripik Kentang', category: 'Camilan', qty: 14, unitCost: 6000, unitPrice: 9500 },
    ];
    for (const item of defaults) {
      this.items.set(item.sku, { ...item });
    }
  }

  getAll(): InventoryItem[] {
    return Array.from(this.items.values()).map((i) => ({ ...i }));
  }

  getTotalUnits(): number {
    let sum = 0;
    this.items.forEach((i) => {
      sum += i.qty;
    });
    return sum;
  }

  restore(items: InventoryItem[]): void {
    this.items.clear();
    for (const item of items) {
      this.items.set(item.sku, { ...item });
    }
  }
}
