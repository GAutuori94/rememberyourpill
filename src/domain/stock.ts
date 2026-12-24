import type { Medicine } from './types';

/** Sotto questi giorni di autonomia si avvisa di chiedere la ricetta. */
export const LOW_STOCK_DAYS = 7;

export const daysLeft = (stock: number, perDose = 1) => Math.floor(stock / perDose);

export const isLowStock = (m: Pick<Medicine, 'stock' | 'perDose'>) =>
  m.stock !== undefined && daysLeft(m.stock, m.perDose) <= LOW_STOCK_DAYS;

/** Si avvisa solo quando si supera la soglia o finisce la scorta, non a ogni dose. */
export function shouldWarnStock(before: number, after: number, perDose = 1): boolean {
  const [b, a] = [daysLeft(before, perDose), daysLeft(after, perDose)];
  return (b > LOW_STOCK_DAYS && a <= LOW_STOCK_DAYS) || (b > 0 && a === 0);
}

export function stockMessage(stock: number, perDose = 1): string {
  const days = daysLeft(stock, perDose);
  return days === 0
    ? 'Scorta finita: chiedi la ricetta.'
    : `Scorta in esaurimento: ${stock} rimaste (circa ${days} ${days === 1 ? 'giorno' : 'giorni'}). Chiedi la ricetta.`;
}
