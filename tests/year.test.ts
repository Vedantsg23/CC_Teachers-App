import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '../src/lib/db';
import { login, openSession, registerTeacher, switchSessionYear, type RegisterInput } from '../src/lib/auth';
import * as repo from '../src/lib/repo';
import { academicYearOf, preferredYear, startableYears, yearFromStart } from '../src/lib/year';

class MemStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
}
Object.assign(globalThis, { sessionStorage: new MemStorage(), localStorage: new MemStorage() });

describe('academic year (सन)', () => {
  it('follows the calendar: June starts the next year', () => {
    expect(academicYearOf(new Date(2026, 4, 31))).toBe('2025-26');
    expect(academicYearOf(new Date(2026, 5, 1))).toBe('2026-27');
    expect(academicYearOf(new Date(2027, 0, 15))).toBe('2026-27');
    expect(academicYearOf(new Date(2099, 11, 31))).toBe('2099-00');
    expect(yearFromStart(2030)).toBe('2030-31');
  });
  it('offers a few earlier years and every year up to ten after the newest — the list moves on, so there is no last year', () => {
    const now = startableYears(['2026-27'], '2026-27');
    expect(now.slice(0, 4)).toEqual(['2023-24', '2024-25', '2025-26', '2027-28']);
    expect(now).toContain('2028-29');
    expect(now[now.length - 1]).toBe('2036-37');
    expect(now).not.toContain('2026-27');
    const later = startableYears(['2026-27', '2027-28', '2028-29'], '2026-27');
    expect(later).not.toContain('2027-28');
    expect(later[later.length - 1]).toBe('2038-39');
    // decades on, the same rule still offers the following years
    expect(startableYears(['2049-50'], '2049-50')).toContain('2050-51');
    expect(startableYears(['2099-00'], '2099-00')).toContain('2100-01');
  });
  it('opens this year or the next one started early, not a year started far ahead by mistake', () => {
    expect(preferredYear([], '2026-27')).toBeNull();
    expect(preferredYear(['2025-26', '2026-27'], '2026-27')).toBe('2026-27');
    expect(preferredYear(['2026-27', '2027-28'], '2026-27')).toBe('2027-28');
    expect(preferredYear(['2026-27', '2035-36'], '2026-27')).toBe('2026-27');
    expect(preferredYear(['2024-25'], '2026-27')).toBe('2024-25');
    expect(preferredYear(['2031-32', '2035-36'], '2026-27')).toBe('2031-32');
  });
});

const reg: RegisterInput = { standard: 6, section: 'ब', displayName: 'सौ. नमुना शिक्षिका', username: 'more6', password: 'pass6666', confirm: 'pass6666', phone: '9876543210', schoolName: 'नमुना शाळा' };

describe('starting a new academic year', () => {
  const thisYear = academicYearOf();
  const next = yearFromStart(Number(thisYear.slice(0, 4)) + 1);
  let scope: repo.Scope;

  beforeAll(async () => {
    await db.delete();
    await db.open();
    await registerTeacher(reg);
    const st = await login('more6', 'pass6666');
    expect(st.year).toBe(thisYear);
    scope = { classId: st.classRoom!.id, userId: st.user.id };
    const mk = (name: string, extra: Partial<ReturnType<typeof repo.emptyStudent>> = {}) => ({ ...repo.emptyStudent(scope.classId), fullName: name, gender: 'F' as const, ...extra });
    await repo.bulkAddStudents(scope, [
      mk('सई महेश देशमुख', { rollNo: 1, regNo: '4702', aadhaar: '499118665246', health: { weight1: '30', height1: '135', weight2: '', height2: '' } }),
      mk('आर्या प्रकाश कुलकर्णी', { rollNo: 2, regNo: '4703' }),
      mk('नमुना सोडलेला विद्यार्थी', { rollNo: 3, status: 'left', leaving: { date: '2026-10-01', reason: 'स्थलांतरामुळे', lastAttended: '', conduct: '', progress: '', remark: '' } }),
      mk('नमुना डेमो', { rollNo: 4, demo: true }),
    ]);
  });

  it('opens the new year with the chosen इयत्ता, bringing only the students still in the class', async () => {
    const u = (await repo.getUser(scope.userId))!;
    const cls = await repo.startNewYear(u, { year: next, standard: 7, section: 'अ', copyStudentsFrom: scope.classId });
    expect(cls.year).toBe(next);
    expect(cls.standard).toBe(7);
    expect(cls.section).toBe('अ');
    const carried = await db.students.where('classId').equals(cls.id).sortBy('rollNo');
    expect(carried.map((s) => s.fullName)).toEqual(['सई महेश देशमुख', 'आर्या प्रकाश कुलकर्णी']);
    expect(carried[0].regNo).toBe('4702');
    expect(carried[0].aadhaar).toBe('499118665246');
    expect(carried[0].health).toBeUndefined(); // वजन / उंची are per year
    expect(carried[0].id).not.toBe((await db.students.where('classId').equals(scope.classId).first())?.id);
    // last year is untouched
    expect(await db.students.where('classId').equals(scope.classId).count()).toBe(4);
    expect((await repo.getMeta())?.years).toContain(next);
    // a remark library comes along
    expect(await db.remarkLibrary.where('classId').equals(cls.id).count()).toBeGreaterThan(0);
  });

  it('refuses to start the same year twice', async () => {
    const u = (await repo.getUser(scope.userId))!;
    await expect(repo.startNewYear(u, { year: next, standard: 7, section: 'अ' })).rejects.toBeInstanceOf(repo.YearExistsError);
  });

  it('logs in to the newest year and can switch back to the earlier one', async () => {
    const st = await login('more6', 'pass6666');
    expect(st.year).toBe(next);
    expect(st.classRoom?.standard).toBe(7);
    const back = await switchSessionYear(st, thisYear);
    expect(back.year).toBe(thisYear);
    expect(back.classRoom?.id).toBe(scope.classId);
    expect(await db.sessions.get(st.token)).toBeUndefined(); // the replaced session is gone
    await expect(switchSessionYear(back, '2001-02')).rejects.toThrow();
    const years = await repo.teacherYears(scope.userId);
    expect(years.map((y) => [y.year, y.standard, y.students])).toEqual([
      [next, 7, 2],
      [thisYear, 6, 3], // 4 records, one has left
    ]);
  });

  it('keeps the subjects of an earlier class of the same इयत्ता, else the new इयत्ता’s defaults', async () => {
    const u = (await repo.getUser(scope.userId))!;
    const later = yearFromStart(Number(next.slice(0, 4)) + 1);
    const c = await repo.startNewYear(u, { year: later, standard: 5, section: 'अ' });
    expect(c.config.subjects.map((s) => s.id)).toContain('evs1'); // इयत्ता ५: परिसर अभ्यास भाग 1
    expect(await db.students.where('classId').equals(c.id).count()).toBe(0); // an empty class
    // a year two ahead is not opened on its own: login stays with next year until then
    const st = await openSession(u);
    expect(st.year).toBe(next);
    expect((await openSession(u, later)).year).toBe(later);
  });
});
