import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { rankCtx } from '../../app/hooks';
import { useAppState } from '../../app/store';
import { MUSCLE_GROUPS } from '../../data/types';
import { computeOverview } from '../../ranking/engine';
import { tierFor } from '../../ranking/tiers';
import type { ProgressPhoto } from '../../photos/types';
import { fmtKg } from '../format';
import { Segmented } from '../components/kit';
import { Icon } from '../icons';
import { closeCompare, openCompare, usePhotoUi, mayShow } from './bus';
import { poseLabel } from './Capture';
import { daysBetween, fmtPhotoDate, usePhotoUrl } from './media';
import '../photos.css';

const endOfDay = (iso: string) => new Date(`${iso}T23:59:59`).getTime();

/** Rang-Aufstiege je Muskelgruppe zwischen zwei Tagen (neutral, nur Leistung – nie das Aussehen) */
export function useRankChanges(a: string, b: string) {
  const s = useAppState();
  return useMemo(() => {
    const ctx = rankCtx(s);
    const before = computeOverview({ ...ctx, asOf: endOfDay(a) });
    const after = computeOverview({ ...ctx, asOf: endOfDay(b) });
    const out: { label: string; from: string; to: string }[] = [];
    for (const g of MUSCLE_GROUPS) {
      const x = after.groups[g.id];
      if (!x) continue;
      const y = before.groups[g.id];
      const to = tierFor(x.elo);
      if (!y) out.push({ label: g.label, from: 'noch ohne Rang', to: to.label });
      else if (x.elo > y.elo && tierFor(y.elo).label !== to.label) out.push({ label: g.label, from: tierFor(y.elo).label, to: to.label });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, b, s.workouts, s.profile.comparisonMode, s.bodyweights, s.equipment]);
}

export function PhotoCompare() {
  const ui = usePhotoUi();
  const s = useAppState();
  const c = ui.compare;
  const [mode, setMode] = useState<'slider' | 'side'>('slider');
  const [pos, setPos] = useState(50);
  const [pick, setPick] = useState<'a' | 'b' | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const pa = c ? s.photos.find((p) => p.id === c.a) : undefined;
  const pb = c ? s.photos.find((p) => p.id === c.b) : undefined;
  // ältere links, neuere rechts
  const [older, newer] = pa && pb && (pa.date > pb.date || (pa.date === pb.date && pa.takenAt > pb.takenAt)) ? [pb, pa] : [pa, pb];
  const isOpen = !!c;
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      closeCompare();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [isOpen]);
  const changes = useRankChanges(older?.date ?? '2000-01-01', newer?.date ?? '2000-01-01');
  if (!c || !older || !newer) return null;
  if (!mayShow(ui, s.photoSettings.lock) || !s.photoSettings.introSeen) return null;

  const days = daysBetween(older.date, newer.date);
  const dw = older.bodyweightKg && newer.bodyweightKg && Math.abs(newer.bodyweightKg - older.bodyweightKg) >= 0.1 ? newer.bodyweightKg - older.bodyweightKg : null;
  const samePose = s.photos.filter((p) => !p.deletedAt && p.pose === older.pose).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.takenAt - b.takenAt));

  const drag = (e: RPointerEvent<HTMLDivElement>) => {
    if (mode !== 'slider' || (e.type === 'pointermove' && e.buttons === 0 && e.pointerType === 'mouse')) return;
    const r = stage.current?.getBoundingClientRect();
    if (!r) return;
    setPos(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)));
  };

  return createPortal(
    <div className="pv pc" role="dialog" aria-modal="true" aria-label="Fotos vergleichen" data-testid="photo-compare">
      <div className="pv-top">
        <button className="icon-btn" onClick={closeCompare} aria-label="Schließen"><Icon name="x" /></button>
        <div className="pv-title"><div className="serif">Vergleich</div><div className="tiny muted">{poseLabel(older.pose)}</div></div>
        <span style={{ width: 44 }} />
      </div>
      <div className="pc-mode"><Segmented value={mode} onChange={setMode} options={[{ value: 'slider', label: 'Schieberegler' }, { value: 'side', label: 'Nebeneinander' }]} /></div>

      {mode === 'slider' ? (
        <div ref={stage} className="pc-stage" onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); drag(e); }} onPointerMove={drag} data-testid="compare-slider">
          <CompareImg photo={newer} />
          <div className="pc-top" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}><CompareImg photo={older} /></div>
          <div className="pc-handle" style={{ left: `${pos}%` }} aria-hidden="true"><i /></div>
          <span className="pc-tag l">{fmtPhotoDate(older.date)}</span>
          <span className="pc-tag r">{fmtPhotoDate(newer.date)}</span>
          <input className="pc-range" type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} aria-label="Vorher / Nachher verschieben" />
        </div>
      ) : (
        <div className="pc-side">
          <figure><CompareImg photo={older} /><figcaption>{fmtPhotoDate(older.date)}</figcaption></figure>
          <figure><CompareImg photo={newer} /><figcaption>{fmtPhotoDate(newer.date)}</figcaption></figure>
        </div>
      )}

      <div className="pv-info">
        <div className="pc-facts">
          <div><b className="num">{days}</b><span>{days === 1 ? 'Tag' : 'Tage'} dazwischen</span></div>
          {dw != null && <div><b className="num">{dw > 0 ? '+' : ''}{fmtKg(dw)} kg</b><span>Körpergewicht</span></div>}
          <div><b className="num">{samePose.filter((p) => p.date >= older.date && p.date <= newer.date).length}</b><span>Fotos in der Zeit</span></div>
        </div>
        {changes.length > 0 ? (
          <div className="pc-ranks" data-testid="compare-ranks">
            <div className="small muted">Deine Leistung in der Zeit</div>
            {changes.map((x) => <div key={x.label} className="small"><b>{x.label}</b> {x.from} → <b className="gold-text">{x.to}</b></div>)}
          </div>
        ) : (
          <div className="small muted">{days >= 14 ? 'Gleiche Ränge wie damals – dranbleiben zählt.' : 'Je mehr Zeit dazwischen liegt, desto mehr siehst du.'}</div>
        )}
        <div className="grid2 mt">
          <button className="btn sm" onClick={() => setPick(pick === 'a' ? null : 'a')} aria-expanded={pick === 'a'}>Vorher ändern</button>
          <button className="btn sm" onClick={() => setPick(pick === 'b' ? null : 'b')} aria-expanded={pick === 'b'}>Nachher ändern</button>
        </div>
        {pick && (
          <div className="pc-strip">
            {samePose.map((p) => (
              <StripThumb key={p.id} photo={p} active={p.id === (pick === 'a' ? older.id : newer.id)} onClick={() => { openCompare(pick === 'a' ? p.id : older.id, pick === 'b' ? p.id : newer.id); setPick(null); }} />
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

function CompareImg({ photo }: { photo: ProgressPhoto }) {
  const full = usePhotoUrl(photo.id, 'full');
  const thumb = usePhotoUrl(photo.id, 'thumb');
  const src = full ?? thumb;
  return src ? <img className="pc-img" src={src} alt={`Foto vom ${fmtPhotoDate(photo.date)}`} draggable={false} /> : <div className="ph-skel pc-img" />;
}

function StripThumb({ photo, active, onClick }: { photo: ProgressPhoto; active: boolean; onClick: () => void }) {
  const url = usePhotoUrl(photo.id, 'thumb');
  return (
    <button className={'pc-strip-item' + (active ? ' on' : '')} onClick={onClick} aria-label={fmtPhotoDate(photo.date)}>
      {url ? <img src={url} alt="" /> : <span className="ph-skel" />}
      <span>{fmtPhotoDate(photo.date)}</span>
    </button>
  );
}
