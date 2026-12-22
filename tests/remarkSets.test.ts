import { beforeAll, describe, expect, it } from 'vitest';
import { db } from '../src/lib/db';
import { login, runSetup } from '../src/lib/auth';
import * as repo from '../src/lib/repo';
import { exportClass, restoreClass } from '../src/lib/backup';
import { SEED_REMARKS } from '../src/lib/defaults';
import { genderForms } from '../src/lib/marathi';
import { STD_6_7, setsForStandard } from '../src/lib/remarkSets';
import type { RemarkCategory } from '../src/lib/types';

// minimal Web Storage for Node
class MemStorage {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
  clear() {
    this.m.clear();
  }
}
Object.assign(globalThis, { sessionStorage: new MemStorage(), localStorage: new MemStorage() });

const SET_SIZE = Object.values(STD_6_7.items).flat().length;
const STARTER = Object.values(SEED_REMARKS).flat().length;
const inSet = (id: string) => id.includes('|s67|');

describe('इयत्ता ६वी–७वी वर्णनात्मक नोंदी — wording', () => {
  it('has every remark of the list, under its subject or area', () => {
    const n = Object.fromEntries(Object.entries(STD_6_7.items).map(([k, v]) => [k, v!.length]));
    expect(n).toEqual({ marathi: 10, hindi: 10, english: 10, math: 10, science: 10, social: 10, art: 7, work: 7, pe: 7, hobby: 15, special: 15, improve: 20, personality: 20 });
    expect(SET_SIZE).toBe(151);
    expect(setsForStandard(6)).toEqual([STD_6_7]);
    expect(setsForStandard(7)).toEqual([STD_6_7]);
    expect(setsForStandard(5)).toEqual([]);
  });

  it('gives the boy’s and the girl’s form', () => {
    expect(genderForms('सहकार्यशील व मित्रत्वाची भावना जपतो/जपते.', 'personality')).toEqual({
      text: 'सहकार्यशील व मित्रत्वाची भावना जपतो.',
      textF: 'सहकार्यशील व मित्रत्वाची भावना जपते.',
    });
    expect(genderForms('आत्मविश्वासाने स्वतःचे विचार व्यक्त करणारा/करणारी विद्यार्थी आहे.', 'personality')).toEqual({
      text: 'आत्मविश्वासाने स्वतःचे विचार व्यक्त करणारा विद्यार्थी आहे.',
      textF: 'आत्मविश्वासाने स्वतःचे विचार व्यक्त करणारी विद्यार्थिनी आहे.',
    });
    expect(genderForms('गद्यांश पढ़कर प्रश्नों के उचित उत्तर देता/देती है।', 'hindi')).toEqual({
      text: 'गद्यांश पढ़कर प्रश्नों के उचित उत्तर देता है।',
      textF: 'गद्यांश पढ़कर प्रश्नों के उचित उत्तर देती है।',
    });
    expect(genderForms('संघभावना व खिलाडूवृत्ती दाखवतो.', 'pe').textF).toBe('संघभावना व खिलाडूवृत्ती दाखवते.');
    // "त्याचा आशय" is the lesson's: it stays त्याचा for a girl
    expect(genderForms(STD_6_7.items.marathi![0], 'marathi').textF).toBe('पाठ लक्षपूर्वक ऐकून त्याचा आशय स्वतःच्या शब्दांत सांगते.');
    expect(genderForms('Listens attentively and follows oral instructions.', 'english').textF).toBe('Listens attentively and follows oral instructions.');
  });

  it('no form is left half-made', () => {
    for (const [cat, list] of Object.entries(STD_6_7.items) as [RemarkCategory, NonNullable<(typeof STD_6_7.items)[RemarkCategory]>][]) {
      const seen = new Set<string>();
      for (const entry of list) {
        const { text, textF } = genderForms(entry, cat);
        expect(text).not.toContain('/');
        expect(textF).not.toContain('/');
        expect(textF, text).not.toMatch(/तो\.$/); // करते, घेते, दाखवते …
        expect(textF, text).not.toMatch(/ता है।$/); // करती है
        expect(seen.has(text), text).toBe(false);
        seen.add(text);
      }
    }
  });
});

describe('इयत्ता ६वी–७वी वर्णनात्मक नोंदी — in the नोंद संच', () => {
  let s7: repo.Scope;
  let s5: repo.Scope;

  beforeAll(async () => {
    await db.delete();
    await db.open();
    await runSetup({
      school: { ...repo.emptySchool(), name: 'जिल्हा परिषद प्राथमिक शाळा नमुना', udise: '27250800000', headmaster: 'मुख्याध्यापक' },
      year: '2026-27',
      adminPassword: 'admin123',
      teachers: [
        { username: 'teacher7', displayName: 'सातवी शिक्षक', standard: 7, section: 'अ', password: 'pass7777' },
        { username: 'teacher5', displayName: 'पाचवी शिक्षक', standard: 5, section: 'अ', password: 'pass5555' },
      ],
    });
    const a7 = await login('teacher7', 'pass7777', '2026-27');
    s7 = { classId: a7.classRoom!.id, userId: a7.user.id };
    const a5 = await login('teacher5', 'pass5555', '2026-27');
    s5 = { classId: a5.classRoom!.id, userId: a5.user.id };
  });

  it('a class of इयत्ता 7 has them, first in each subject, with the girl’s forms', async () => {
    const lib = await repo.listLibrary(s7);
    expect(lib).toHaveLength(SET_SIZE + STARTER);
    const marathi = lib.filter((i) => i.category === 'marathi');
    expect(marathi).toHaveLength(10 + SEED_REMARKS.marathi.length);
    expect(marathi[0].text).toBe('पाठ लक्षपूर्वक ऐकून त्याचा आशय स्वतःच्या शब्दांत सांगतो.');
    expect(marathi[9].text).toBe('स्वतःचे विचार आत्मविश्वासाने मौखिक व लेखी स्वरूपात व्यक्त करतो.');
    const p = lib.find((i) => i.text === 'प्रामाणिक, नम्र व जबाबदार स्वभावाचा आहे.');
    expect(p?.category).toBe('personality');
    expect(p?.textF).toBe('प्रामाणिक, नम्र व जबाबदार स्वभावाची आहे.');
    expect(lib.find((i) => i.text === 'हिंदी शब्दलेखन व वाक्यरचनेचा सराव करावा.')?.category).toBe('improve');
    expect(lib.find((i) => i.text === 'गायन व संगीताची आवड आहे.')?.category).toBe('hobby');
    expect(lib.find((i) => i.text === 'नियमित उपस्थिती व वेळेचे भान राखतो.')?.category).toBe('special');
  });

  it('a class of इयत्ता 5 gets them only from the button, once', async () => {
    const before = await repo.listLibrary(s5);
    expect(before.some((i) => inSet(i.id))).toBe(false);
    expect(await repo.addRemarkSet(s5, 's67')).toBe(SET_SIZE);
    expect(await repo.addRemarkSet(s5, 's67')).toBe(0);
    expect(await repo.listLibrary(s5)).toHaveLength(before.length + SET_SIZE);
    await expect(repo.addRemarkSet(s5, 'nope')).rejects.toBeInstanceOf(repo.NotFoundError);
  });

  it('a class made before this update gets them when opened; a remark the teacher removes stays removed', async () => {
    await db.remarkLibrary
      .where('classId')
      .equals(s7.classId)
      .filter((i) => inSet(i.id))
      .delete();
    expect((await repo.listLibrary(s7)).some((i) => inSet(i.id))).toBe(false);
    await login('teacher7', 'pass7777', '2026-27');
    const lib = await repo.listLibrary(s7);
    expect(lib.filter((i) => inSet(i.id))).toHaveLength(SET_SIZE);
    const one = lib.find((i) => i.text === 'तक्ते व आलेख वाचून निष्कर्ष काढतो.')!;
    await repo.deleteRemarkItem(s7, one.id);
    await login('teacher7', 'pass7777', '2026-27');
    expect((await repo.listLibrary(s7)).some((i) => i.text === one.text)).toBe(false);
    expect(await repo.addRemarkSet(s7, 's67')).toBe(1); // the button brings it back
  });

  it('मूळ संच पुन्हा आणा keeps them, and an older backup gets them back', async () => {
    await repo.addRemarkItem(s7, 'marathi', 'स्वतःची नोंद.');
    await repo.resetLibrary(s7);
    expect(await repo.listLibrary(s7)).toHaveLength(SET_SIZE + STARTER);
    const backup = await exportClass(s7);
    const old = { ...backup, remarkLibrary: backup.remarkLibrary.filter((i) => !inSet(i.id)) };
    await restoreClass(s7, old);
    const lib = await repo.listLibrary(s7);
    expect(lib).toHaveLength(SET_SIZE + STARTER);
    expect(lib.filter((i) => i.category === 'english')[0].text).toBe('Understands the main idea of the lesson and responds appropriately.');
  });
});
