import { BUSINESS_TYPE_LABELS } from './businessConfig';
import { EconomyManager } from './EconomyManager';
import { InventoryManager } from './InventoryManager';
import type { BusinessBlueprint, BusinessSnapshot, BusinessStatus } from './types';

/**
 * Modular BusinessManager — decouples business state, finances, and inventory
 * from any specific building geometry or store type.
 */
export class BusinessManager {
  readonly blueprint: BusinessBlueprint;
  readonly economy: EconomyManager;
  readonly inventory: InventoryManager;
  private status: BusinessStatus = 'setup';
  private holdingItemName: string | null = null;

  constructor(blueprint: BusinessBlueprint) {
    this.blueprint = blueprint;
    this.economy = new EconomyManager(blueprint.initialCapital);
    this.inventory = new InventoryManager();
  }

  getStatus(): BusinessStatus {
    return this.status;
  }

  toggleOpen(): BusinessStatus {
    this.status = this.status === 'open' ? 'closed' : 'open';
    return this.status;
  }

  setStatus(status: BusinessStatus): void {
    this.status = status;
  }

  getHoldingItem(): string | null {
    return this.holdingItemName;
  }

  setHoldingItem(item: string | null): void {
    this.holdingItemName = item;
  }

  getSnapshot(doorOpen: boolean, isPlayerInside: boolean): BusinessSnapshot {
    return {
      id: this.blueprint.id,
      name: this.blueprint.name,
      typeLabel: BUSINESS_TYPE_LABELS[this.blueprint.type],
      status: this.status,
      cashBalance: this.economy.getCashBalance(),
      dailyRevenue: this.economy.getDailyRevenue(),
      dailyExpenses: this.economy.getDailyExpenses(),
      netProfit: this.economy.getNetProfit(),
      doorOpen,
      isPlayerInside,
      holdingItemName: this.holdingItemName,
    };
  }
}
