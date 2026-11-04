/** A new academic year has begun (June): offer to open or start it. */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useSession } from '../app/session';
import * as repo from '../lib/repo';
import { academicYearOf } from '../lib/year';
import { Icon } from './Icon';
import { useFeedback } from './feedback';
import { Button, LinkButton } from './ui';

const hideKey = (from: string, to: string) => `cce.yearHint.${from}.${to}`;

function hidden(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function YearBanner() {
  const { user, cls, switchYear } = useSession();
  const { toast } = useFeedback();
  const now = academicYearOf();
  const teacherId = user?.role === 'teacher' ? user.id : '';
  const years = useLiveQuery(() => (teacherId ? repo.teacherYears(teacherId) : Promise.resolve([])), [teacherId, cls?.id]);
  const [closed, setClosed] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!teacherId || !cls || !years || cls.year >= now) return null;
  const key = hideKey(cls.year, now);
  if (closed || hidden(key)) return null;
  const hasNow = years.some((y) => y.year === now);
  const later = () => {
    try {
      localStorage.setItem(key, '1');
    } catch {
      /* shown again next time */
    }
    setClosed(true);
  };

  return (
    <div className="no-print mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-[#c8d6ea] bg-ink-soft px-4 py-3 text-[15px] text-ink-deep">
      <Icon name="calendar" size={22} />
      <p className="min-w-0 flex-1">
        {hasNow ? (
          <>
            तुम्ही <b>सन {cls.year}</b> ची माहिती पाहत आहात. चालू शैक्षणिक वर्ष <b>सन {now}</b> आहे.
          </>
        ) : (
          <>
            नवीन शैक्षणिक वर्ष <b>सन {now}</b> सुरू झाले आहे. सन {cls.year} ची माहिती जपून राहील.
          </>
        )}
      </p>
      {hasNow ? (
        <Button
          variant="primary"
          size="sm"
          icon="right"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await switchYear(now);
              toast(`सन ${now} उघडले.`);
            } catch (e) {
              toast(e instanceof Error ? e.message : 'वर्ष उघडता आले नाही.', 'error');
            } finally {
              setBusy(false);
            }
          }}
        >
          सन {now} उघडा
        </Button>
      ) : (
        <LinkButton to="/settings/year" variant="primary" size="sm" icon="plus">
          नवीन वर्ष सुरू करा
        </LinkButton>
      )}
      <button type="button" className="btn btn-ghost btn-sm" onClick={later}>
        नंतर
      </button>
    </div>
  );
}
