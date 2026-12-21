/**
 * सेटिंग्ज → शैक्षणिक वर्ष: open any year of this teacher, or start a new
 * one (इयत्ता / तुकडी as chosen, optionally with this year's students).
 * Every year keeps its own students, marks, attendance, remarks and दाखले.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useSession, useTeacher } from '../../app/session';
import { SECTIONS, standardLabel, STANDARD_WORDS } from '../../lib/labels';
import * as repo from '../../lib/repo';
import { track } from '../../lib/saveStatus';
import { academicYearOf, startableYears, yearFromStart, yearStart, YEARS_AHEAD } from '../../lib/year';
import { useFeedback } from '../../components/feedback';
import { Button, Checkbox, Notice, Panel, SelectField } from '../../components/ui';

export function YearSection() {
  const { user, cls } = useTeacher();
  const { switchYear } = useSession();
  const { toast } = useFeedback();
  const nav = useNavigate();
  const years = useLiveQuery(() => repo.teacherYears(user.id), [user.id, cls.id]);
  const [busy, setBusy] = useState('');
  if (!years) return null;

  const open = async (year: string) => {
    setBusy(year);
    try {
      await switchYear(year);
      toast(`सन ${year} उघडले.`);
      nav('/');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'वर्ष उघडता आले नाही.', 'error');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="grid gap-4">
      <Panel title="तुमची शैक्षणिक वर्षे">
        <p className="mb-3 text-[15px]">
          आता उघडलेले: <b>सन {cls.year}</b> — इयत्ता {standardLabel(cls.standard)}, तुकडी {cls.section}
        </p>
        <ul className="grid gap-2" aria-label="शैक्षणिक वर्षे">
          {years.map((y) => (
            <li key={y.classId} className="flex flex-wrap items-center gap-3 rounded-lg border border-rule px-3 py-2.5" data-testid={`year-${y.year}`}>
              <div className="min-w-0 flex-1">
                <div className="text-[16px] font-semibold text-ink-deep">सन {y.year}</div>
                <div className="text-[14px] text-muted">
                  इयत्ता {standardLabel(y.standard)}, तुकडी {y.section} — {y.students} विद्यार्थी
                </div>
              </div>
              {y.year === cls.year ? (
                <span className="rounded-full bg-ink-soft px-3 py-1 text-[13.5px] font-semibold text-ink">उघडले आहे</span>
              ) : (
                <Button size="sm" icon="right" loading={busy === y.year} disabled={!!busy} onClick={() => void open(y.year)}>
                  हे वर्ष उघडा
                </Button>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[14px] text-muted">प्रत्येक वर्षाची माहिती (विद्यार्थी, गुण, उपस्थिती, नोंदी, दाखले) वेगळी जपून राहते. कोणतेही वर्ष उघडून पाहता, बदलता व छापता येते.</p>
      </Panel>
      <NewYearForm existing={years.map((y) => y.year)} count={years.find((y) => y.classId === cls.id)?.students ?? 0} />
    </div>
  );
}

function NewYearForm({ existing, count }: { existing: string[]; count: number }) {
  const { user, cls } = useTeacher();
  const { switchYear } = useSession();
  const { toast, confirm } = useFeedback();
  const nav = useNavigate();
  const options = startableYears(existing, academicYearOf());
  const latest = existing.length ? Math.max(...existing.map(yearStart)) : yearStart(academicYearOf()) - 1;
  const suggested = yearFromStart(latest + 1);
  const [year, setYear] = useState(options.includes(suggested) ? suggested : (options[options.length - 1] ?? ''));
  const [standard, setStandard] = useState(cls.standard);
  const [section, setSection] = useState(cls.section);
  const [copy, setCopy] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  // moving up with the class (इयत्ता + 1) brings the students unless the teacher says otherwise
  const bring = copy ?? standard === cls.standard + 1;
  if (!options.length) return null;

  const start = async () => {
    const what = bring ? `सन ${cls.year} मधील ${count} विद्यार्थ्यांची माहिती नवीन वर्गात आणली जाईल.` : 'वर्ग रिकामा सुरू होईल — विद्यार्थी नंतर जोडा किंवा Excel मधून आणा.';
    const ok = await confirm({
      title: `सन ${year} सुरू करायचे?`,
      message: `इयत्ता ${standardLabel(standard)}, तुकडी ${section}. ${what} गुण, उपस्थिती व वर्णनात्मक नोंदी नवीन वर्षात रिकाम्या असतील; सन ${cls.year} ची माहिती जशीच्या तशी राहील.`,
      confirmLabel: 'नवीन वर्ष सुरू करा',
    });
    if (!ok) return;
    setBusy(true);
    try {
      await track(repo.startNewYear(user, { year, standard, section, copyStudentsFrom: bring ? cls.id : undefined }));
      await switchYear(year);
      toast(`सन ${year} सुरू झाले.`);
      nav('/');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'नवीन वर्ष सुरू करता आले नाही.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="नवीन शैक्षणिक वर्ष सुरू करा">
      <p className="mb-4 text-[14.5px] text-muted" data-testid="years-no-limit">
        ॲप दर वर्षी वापरता येते — {yearFromStart(latest + 1)}, {yearFromStart(latest + 2)}, {yearFromStart(latest + 3)} … असे पुढील प्रत्येक सन सुरू करता येते, वर्षांना शेवट नाही. यादीत पुढील {YEARS_AHEAD} वर्षे दिसतात व नवीन वर्ष सुरू केल्यावर यादी पुढे सरकते. दर वर्षी जूनमध्ये ॲप नवीन वर्ष सुरू करण्याची सूचना देते.
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField label="सन" value={year} onChange={setYear} options={options.map((y) => ({ value: y, label: `सन ${y}` }))} />
        <SelectField
          label="इयत्ता"
          value={String(standard)}
          onChange={(v) => setStandard(Number(v))}
          options={Object.entries(STANDARD_WORDS)
            .slice(0, 8)
            .map(([k, w]) => ({ value: k, label: `${w} (${k})` }))}
        />
        <SelectField label="तुकडी" value={section} onChange={setSection} options={SECTIONS.map((s) => ({ value: s, label: s }))} />
      </div>
      <div className="mt-4">
        <Checkbox
          label={`सन ${cls.year} मधील ${count} विद्यार्थ्यांची माहिती नवीन वर्गात आणा`}
          hint="नाव, जन्मतारीख, आधार, पालक इ. माहिती येते; शाळा सोडलेले विद्यार्थी येत नाहीत. विद्यार्थ्यांसोबत पुढील इयत्तेत जात असल्यास हे निवडा."
          checked={bring}
          onChange={setCopy}
        />
      </div>
      <div className="mt-4">
        <Notice>नवीन वर्ष सुरू केल्यावर ते आपोआप उघडते. सन {cls.year} ची माहिती पाहण्यासाठी वरील यादीतून “हे वर्ष उघडा” वापरा.</Notice>
      </div>
      <div className="mt-4">
        <Button variant="primary" icon="plus" loading={busy} disabled={!year} onClick={() => void start()}>
          सन {year} सुरू करा
        </Button>
      </div>
    </Panel>
  );
}
