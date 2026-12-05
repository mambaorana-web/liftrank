import { useState } from 'react';
import { deleteWorkout, restoreWorkout, useAppState } from '../../app/store';
import { navigate } from '../../app/router';
import { weekStreak } from '../../ranking/progress';
import { fmtDate, fmtDateLong, fmtDuration, fmtKg, fmtTime, monthLabel } from '../format';
import { Icon } from '../icons';
import { Empty, Sheet, toast } from '../components/kit';
import { photosByDate } from './Photos';
import { openViewer } from '../photos/bus';
import { localDate } from '../../photos/logic';
import { RecapLink } from './Recap';

const TYPE_SHORT = { warmup: 'A', work: '', drop: 'D', failure: 'V' } as const;

export function HistoryScreen() {
  const s = useAppState();
  const [open, setOpen] = useState<string | null>(null);
  const done = s.workouts.filter((w) => !w.deletedAt && w.endedAt);
  const streak = weekStreak(s.workouts, s.profile.streakTarget);
  const month = new Date();
  month.setDate(1);
  month.setHours(0, 0, 0, 0);
  const thisMonth = done.filter((w) => w.startedAt >= month.getTime()).length;
  const totalVolume = done.reduce((sum, w) => sum + w.exercises.reduce((a, we) => a + we.sets.reduce((b, x) => b + (x.type !== 'warmup' && x.weight && x.reps ? x.weight * x.reps : 0), 0), 0), 0);

  // Heatmap der letzten 18 Wochen
  const weeks = 18;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - (weeks - 1) * 7);
  const photoMap = photosByDate(s.photos);
  const photoIds = [...s.photos].filter((p) => !p.deletedAt).sort((a, b) => (a.date === b.date ? b.takenAt - a.takenAt : a.date < b.date ? 1 : -1)).map((p) => p.id);
  const perDay = new Map<string, number>();
  for (const w of done) {
    const k = new Date(w.startedAt).toDateString();
    perDay.set(k, (perDay.get(k) ?? 0) + 1);
  }
  const cells = Array.from({ length: weeks * 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const n = perDay.get(d.toDateString()) ?? 0;
    return { d, n, future: d > today, photos: photoMap.get(localDate(d)) };
  });

  const byMonth = new Map<string, typeof done>();
  for (const w of done) {
    const k = monthLabel(w.startedAt);
    byMonth.set(k, [...(byMonth.get(k) ?? []), w]);
  }
  const sel = s.workouts.find((w) => w.id === open);

  return (
    <div className="screen">
      <div className="header">
        <div>
          <h1>Verlauf</h1>
          <div className="sub">{done.length} Trainings insgesamt</div>
        </div>
      </div>
      {done.length > 0 && <div style={{ marginBottom: 14 }}><RecapLink /></div>}
      <div className="grid3">
        <div className="kpi"><div className="v">{thisMonth}</div><div className="l">diesen Monat</div></div>
        <div className="kpi"><div className="v">{streak}</div><div className="l">Wochen-Streak (≥ {s.profile.streakTarget}×)</div></div>
        <div className="kpi"><div className="v">{fmtKg(totalVolume / 1000, 1)} t</div><div className="l">Volumen gesamt</div></div>
      </div>

      <div className="section-title">Trainingstage</div>
      <div className="card">
        <div className="heat" aria-label="Trainingstage der letzten 18 Wochen">
          {cells.map((c, i) =>
            c.photos ? (
              <button key={i} className={'heat-ph ' + (c.n >= 2 ? 'l3' : c.n === 1 ? 'l2' : '')} onClick={() => openViewer(c.photos![0], photoIds)} aria-label={`Fortschrittsfoto vom ${c.d.toLocaleDateString('de-DE')} ansehen`} data-testid="heat-photo" />
            ) : (
              <i key={i} className={c.n >= 2 ? 'l3' : c.n === 1 ? 'l2' : ''} style={c.future ? { opacity: 0.25 } : undefined} title={c.d.toLocaleDateString('de-DE')} />
            ),
          )}
        </div>
        <div className="spread tiny faint mt"><span>vor 18 Wochen</span>{photoMap.size > 0 && <span className="row" style={{ gap: 5 }}><span className="heat-ph-legend" aria-hidden="true" />Foto</span>}<span>heute</span></div>
      </div>

      {done.length === 0 && (
        <div className="card mt">
          <Empty icon="calendar" title="Noch keine Trainings" action={<button className="btn primary" onClick={() => navigate('training')}>Training starten</button>} />
        </div>
      )}
      {[...byMonth.entries()].map(([m, list]) => (
        <div key={m}>
          <div className="section-title">{m}</div>
          <div className="card flush list">
            {list.map((w) => {
              const vol = w.exercises.reduce((a, we) => a + we.sets.reduce((b, x) => b + (x.type !== 'warmup' && x.weight && x.reps ? x.weight * x.reps : 0), 0), 0);
              return (
                <button key={w.id} className="list-item" onClick={() => setOpen(w.id)}>
                  <div className="kpi" style={{ padding: '6px 10px', minWidth: 52, textAlign: 'center' }}>
                    <div style={{ fontWeight: 800, fontSize: 18 }}>{new Date(w.startedAt).getDate()}</div>
                    <div className="tiny muted">{fmtDate(w.startedAt).slice(0, 2)}</div>
                  </div>
                  <div className="grow">
                    <div className="title">{w.name}</div>
                    <div className="meta">{fmtDuration((w.endedAt ?? w.startedAt) - w.startedAt)} · {w.exercises.length} Übungen · {fmtKg(vol, 0)} kg</div>
                  </div>
                  <Icon name="chevron" className="chev" />
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <Sheet open={!!sel} onClose={() => setOpen(null)} title={sel?.name}>
        {sel && (
          <>
            <div className="muted small" style={{ marginTop: -8 }}>
              {fmtDateLong(sel.startedAt)} · {fmtTime(sel.startedAt)}–{fmtTime(sel.endedAt ?? sel.startedAt)}
            </div>
            {sel.exercises.map((we) => {
              const ex = s.exercises.find((e) => e.id === we.exerciseId);
              return (
                <div key={we.id} className="card mt">
                  <div style={{ fontWeight: 700 }}>{ex?.name ?? 'Gelöschte Übung'}</div>
                  {we.note && <div className="muted small">{we.note}</div>}
                  <div className="row wrap mt" style={{ gap: 6 }}>
                    {we.sets.map((x, i) => (
                      <span key={i} className={'chip' + (x.type === 'warmup' ? ' mittel' : '')}>
                        {TYPE_SHORT[x.type]}
                        {fmtKg(x.weight)} × {x.reps}
                        {x.singleArm ? ' (1 Arm)' : ''}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
            <button
              className="btn danger block mt2"
              onClick={() => {
                const id = sel.id;
                deleteWorkout(id);
                setOpen(null);
                toast('Training gelöscht', { label: 'Rückgängig', run: () => restoreWorkout(id) }, 5000);
              }}
            >
              <Icon name="trash" /> Training löschen
            </button>
          </>
        )}
      </Sheet>
    </div>
  );
}
