/**
 * Academic years (शैक्षणिक वर्ष / सन): "2026-27" runs from June 2026 to
 * May 2027. The app is not tied to one year — each class belongs to a year
 * and a teacher can start the next one whenever it begins.
 */

/** The academic year a date falls in: June starts a new year. */
export function academicYearOf(d: Date = new Date()): string {
  const y = d.getFullYear();
  const start = d.getMonth() >= 5 ? y : y - 1;
  return yearFromStart(start);
}

/** 2027 → "2027-28" */
export function yearFromStart(start: number): string {
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

export function yearStart(year: string): number {
  return Number(year.slice(0, 4));
}

/** Years a teacher can start: a few before this year up to the one after the latest, minus those that exist. */
export function startableYears(existing: string[], now: string = academicYearOf()): string[] {
  const latest = Math.max(yearStart(now), ...existing.map(yearStart).filter(Number.isFinite));
  const out: string[] = [];
  for (let s = yearStart(now) - 3; s <= latest + 1; s++) {
    const y = yearFromStart(s);
    if (!existing.includes(y)) out.push(y);
  }
  return out;
}
