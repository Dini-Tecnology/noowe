import { parseDaySchedule, type Shift } from '@okinawa/shared/utils/opening-hours';

/** Valem só enquanto o parâmetro do restaurante não chegou (F3-6). */
export const DEFAULT_GRID = { intervalMin: 30, minStayMin: 60 } as const;
export type SlotGrid = { intervalMin?: number | null; minStayMin?: number | null };
export interface DayHours {
  shifts: Shift[];
  closed: boolean;
}

/** Dia sem dados no banco = null; dia fechado ou sem turno = closed. */
export function parseDayHours(entry: unknown): DayHours | null {
  if (!entry || typeof entry !== 'object') return null;
  return parseDaySchedule(entry);
}

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/**
 * Gera os horários entre `open` e `close - permanência mínima`, no intervalo do restaurante,
 * filtrando o passado quando a data selecionada é hoje. `leadMinutes` é a antecedência
 * mínima do restaurante (F3-6), a mesma que o servidor confere.
 */
export function buildTimeSlots(hours: DayHours, date: Date, now = new Date(), leadMinutes = 0, grid: SlotGrid = {}): string[] {
  const interval = grid.intervalMin || DEFAULT_GRID.intervalMin;
  const minStay = grid.minStayMin ?? DEFAULT_GRID.minStayMin;
  const isToday = toDateKey(date) === toDateKey(now);
  const minMinutesToday = isToday ? now.getHours() * 60 + now.getMinutes() + leadMinutes : -Infinity;
  const slots = new Set<string>();
  // Cada turno gera os próprios horários — o intervalo entre turnos fica sem slots.
  for (const shift of [...hours.shifts].sort((a, b) => a.open.localeCompare(b.open))) {
    const [openH, openM] = shift.open.split(':').map(Number);
    const [closeH, closeM] = shift.close.split(':').map(Number);
    const openMin = openH * 60 + openM;
    // Fechamento pós-meia-noite (ex.: 00:30) rola para o dia seguinte.
    const rawCloseMin = closeH * 60 + closeM;
    const closeMin = rawCloseMin <= openMin ? rawCloseMin + 24 * 60 : rawCloseMin;
    const lastSlot = closeMin - minStay;
    for (let minutes = openMin; minutes <= lastSlot; minutes += interval) {
      if (minutes < minMinutesToday) continue;
      const displayMinutes = minutes % (24 * 60);
      const h = Math.floor(displayMinutes / 60);
      const m = displayMinutes % 60;
      slots.add(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    }
  }
  return [...slots];
}

