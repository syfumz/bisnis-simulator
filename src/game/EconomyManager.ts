/**
 * Modular EconomyManager — tracks cash balance, revenue, expenses, and net profit
 * using real integer Rupiah accounting.
 */
export class EconomyManager {
  private cashBalance: number;
  private dailyRevenue = 0;
  private dailyExpenses = 0;

  constructor(initialCapital: number) {
    this.cashBalance = Math.max(0, Math.round(initialCapital));
  }

  getCashBalance(): number {
    return this.cashBalance;
  }

  getDailyRevenue(): number {
    return this.dailyRevenue;
  }

  getDailyExpenses(): number {
    return this.dailyExpenses;
  }

  getNetProfit(): number {
    return this.dailyRevenue - this.dailyExpenses;
  }

  recordRevenue(amount: number): void {
    const clean = Math.max(0, Math.round(amount));
    this.cashBalance += clean;
    this.dailyRevenue += clean;
  }

  recordExpense(amount: number): boolean {
    const clean = Math.max(0, Math.round(amount));
    if (clean > this.cashBalance) return false;
    this.cashBalance -= clean;
    this.dailyExpenses += clean;
    return true;
  }

  restore(cashBalance: number, dailyRevenue: number, dailyExpenses: number): void {
    this.cashBalance = Math.round(cashBalance);
    this.dailyRevenue = Math.round(dailyRevenue);
    this.dailyExpenses = Math.round(dailyExpenses);
  }
}

export function formatRupiah(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return amount < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}
