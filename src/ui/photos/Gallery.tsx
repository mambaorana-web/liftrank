import { useEffect, useMemo, useRef, useState } from 'react';
import { deletePhoto, purgePhoto, restorePhoto, updatePhoto, useAppState } from '../../app/store';
import { authenticate, isNative } from '../../native/bridge';
import { groupByMonth, photoDays, photoWeekStreak } from '../../photos/logic';
import type { ProgressPhoto } from '../../photos/types';
import { haptic, Sheet, toast } from '../components/kit';
import { Flame } from '../components/Flame';
import { Icon } from '../icons';
import { closeGallery, mayShow, openCapture, openCompare, openTimelapse, openViewer, setUnlocked, usePhotoUi } from './bus';
import { poseLabel } from './Capture';
import { fmtPhotoDate, usePhotoUrl } from './media';
import '../photos.css';


export function Thumb({ photo, onClick, label, testId, selecting, picked, onLongPress }: { photo: ProgressPhoto; onClick?: () => void; label?: string; testId?: string; selecting?: boolean; picked?: boolean; onLongPress?: () => void }) {
  const url = usePhotoUrl(photo.id, 'thumb');
  // Lange drücken startet die Auswahl (wie in der Fotos-App); der Klick danach wird geschluckt
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fired = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const base = label ?? `Foto vom ${fmtPhotoDate(photo.date)}, ${poseLabel(photo.pose)}${photo.favorite ? ', Favorit' : ''}`;
  return (
    <div className={'ph-cell' + (selecting ? ' selecting' : '') + (picked ? ' picked' : '')}>
      <button
        className="ph-thumb"
        onClick={() => {
          if (fired.current) {
            fired.current = false;
            return;
          }
          onClick?.();
        }}
        onPointerDown={(e) => {
          fired.current = false;
          start.current = { x: e.clientX, y: e.clientY };
          if (!onLongPress || selecting) return;
          cancel();
          timer.current = setTimeout(() => {
            fired.current = true;
            onLongPress();
          }, 450);
        }}
        onPointerMove={(e) => start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10 && cancel()}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onContextMenu={(e) => onLongPress && e.preventDefault()}
        aria-label={selecting ? `${base}${picked ? ', ausgewählt' : ''}` : base}
        aria-pressed={selecting ? !!picked : undefined}
        data-testid={testId}
      >
        {url ? <img src={url} alt="" loading="lazy" draggable={false} /> : <span className="ph-skel" />}
        <span className="ph-date">{fmtPhotoDate(photo.date).replace(/\s\d{4}$/, '')}</span>
        {selecting && <span className="ph-check" aria-hidden="true">{picked && <Icon name="check" size={16} stroke={3} />}</span>}
      </button>
      {!selecting && <FavStar photo={photo} />}
    </div>
  );
}

/** Stern unten rechts auf jedem Bild: ein Tipp markiert den Favoriten (mit kleinem Funkeln) */
function FavStar({ photo }: { photo: ProgressPhoto }) {
  const on = !!photo.favorite;
  const [burst, setBurst] = useState(0);
  return (
    <button
      type="button"
      className={'ph-star' + (on ? ' on' : '')}
      onClick={() => {
        updatePhoto(photo.id, { favorite: !on });
        if (!on) setBurst((b) => b + 1);
        haptic(on ? 'tap' : 'success');
      }}
      aria-pressed={on}
      aria-label={on ? 'Favorit entfernen' : 'Als Favorit markieren'}
      data-testid="thumb-fav"
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" key={on ? 'on' : 'off'}>
        <defs>
          <linearGradient id="phStarGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFF3CF" />
            <stop offset=".45" stopColor="#EAD7A8" />
            <stop offset="1" stopColor="#B8893F" />
          </linearGradient>
        </defs>
        <path d="M12 2.6l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill={on ? 'url(#phStarGold)' : 'rgba(6,8,20,.25)'} stroke={on ? '#FFF6DA' : 'rgba(255,250,240,.92)'} strokeWidth={on ? 0.8 : 1.6} strokeLinejoin="round" />
      </svg>
      {burst > 0 && on && (
        <span className="ph-burst" key={burst} aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((k) => <i key={k} style={{ ['--a' as string]: `${k * 60}deg` }} />)}
        </span>
      )}
    </button>
  );
}

export function GallerySheet() {
  const ui = usePhotoUi();
  const s = useAppState();
  const open = ui.gallery;
  const ok = mayShow(ui, s.photoSettings.lock);
  const [filter, setFilter] = useState<string>('alle');
  const [trash, setTrash] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [confirmDel, setConfirmDel] = useState(false);
  const [confirmPurge, setConfirmPurge] = useState(false);

  useEffect(() => {
    if (open) setTrash(false);
    setSelecting(false);
    setPicked(new Set());
  }, [open]);
  useEffect(() => setConfirmDel(false), [picked, selecting]);

  const startSelect = (id?: string) => {
    setSelecting(true);
    setPicked(new Set(id ? [id] : []));
    if (id) haptic('tap');
  };
  const stopSelect = () => {
    setSelecting(false);
    setPicked(new Set());
  };
  const togglePick = (id: string) => {
    const n = new Set(picked);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    setPicked(n);
  };
  const deletePicked = () => {
    const ids = [...picked];
    ids.forEach((id) => deletePhoto(id));
    haptic('warn');
    toast(ids.length === 1 ? 'Foto gelöscht – 30 Tage in „Zuletzt gelöscht“' : `${ids.length} Fotos gelöscht – 30 Tage in „Zuletzt gelöscht“`, { label: 'Rückgängig', run: () => ids.forEach((id) => restorePhoto(id)) }, 6000);
    stopSelect();
  };

  const alive = s.photos.filter((p) => !p.deletedAt);
  const deleted = s.photos.filter((p) => p.deletedAt).sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
  const poses = [...new Set(alive.map((p) => p.pose))];
  const shown = alive.filter((p) => (filter === 'alle' ? true : filter === 'fav' ? p.favorite : p.pose === filter));
  const groups = useMemo(() => groupByMonth(shown), [shown]);
  const ids = groups.flatMap((g) => g.photos.map((p) => p.id));
  const days = photoDays(s.photos).length;
  const streak = photoWeekStreak(s.photos);
  const compareStart = () => {
    const pose = filter !== 'alle' && filter !== 'fav' ? filter : alive.length ? alive[alive.length - 1].pose : null;
    const list = alive.filter((p) => p.pose === pose).sort((a, b) => (a.date === b.date ? a.takenAt - b.takenAt : a.date < b.date ? -1 : 1));
    if (list.length < 2) return toast('Für einen Vergleich brauchst du zwei Fotos derselben Pose.');
    openCompare(list[0].id, list[list.length - 1].id);
  };
  const lapseStart = () => {
    const pose = filter !== 'alle' && filter !== 'fav' ? filter : alive.length ? alive[alive.length - 1].pose : null;
    if (!pose || alive.filter((p) => p.pose === pose).length < 2) return toast('Für den Zeitraffer brauchst du mindestens zwei Fotos derselben Pose.');
    openTimelapse(pose);
  };

  return (
    <Sheet open={open} onClose={closeGallery} title="Mein Weg" wide tall>
      {open && !ok && <LockGate onUnlock={() => setUnlocked(true)} />}
      {open && ok && (
        <div className="stack" data-testid="gallery">
          <div className="ph-stats">
            <div><b className="num">{alive.length}</b><span>Fotos</span></div>
            <div><b className="num">{days}</b><span>Foto-Tage</span></div>
            <div><b className="num row" style={{ gap: 4, justifyContent: 'center' }}>{streak}{streak > 0 && <Flame value={streak} unit="weeks" size={18} />}</b><span>Wochen-Serie</span></div>
          </div>
          <div className="grid3">
            <button className="btn sm primary" onClick={() => openCapture()} data-testid="gallery-add"><Icon name="plus" /> Foto</button>
            <button className="btn sm" onClick={compareStart} data-testid="gallery-compare">Vergleich</button>
            <button className="btn sm" onClick={lapseStart} data-testid="gallery-timelapse"><Icon name="play" /> Zeitraffer</button>
          </div>
          {alive.length > 0 && (
            <div className="ph-toolbar">
            <div className="ph-filters" role="group" aria-label="Fotos filtern">
              {['alle', ...poses, 'fav'].map((f) => (
                <button key={f} className={'chip' + (filter === f ? ' accent' : '')} onClick={() => setFilter(f)} aria-pressed={filter === f}>
                  {f === 'alle' ? 'Alle' : f === 'fav' ? '★ Favoriten' : poseLabel(f)}
                </button>
              ))}
            </div>
            <button className={'btn sm ph-select' + (selecting ? ' primary' : ' ghost')} onClick={() => (selecting ? stopSelect() : startSelect())} data-testid="gallery-select">{selecting ? 'Fertig' : 'Auswählen'}</button>
            </div>
          )}
          {alive.length === 0 && (
            <div className="ph-empty">
              <div className="serif" style={{ fontSize: 22 }}>Tag 1 wartet</div>
              <p className="muted small">Mach heute dein erstes Foto. In ein paar Wochen siehst du hier deinen Weg – Tag für Tag.</p>
              <button className="btn primary" onClick={() => openCapture()}>Erstes Foto machen</button>
            </div>
          )}
          {alive.length > 0 && shown.length === 0 && <div className="muted small center">Keine Fotos für diesen Filter.</div>}
          {groups.map((g) => (
            <section key={g.key}>
              <div className="section-title">{g.label}<span className="tiny muted" style={{ order: 2, marginLeft: 8 }}>{g.photos.length} {g.photos.length === 1 ? 'Foto' : 'Fotos'}</span></div>
              <div className="ph-grid">
                {g.photos.map((p) => <Thumb key={p.id} photo={p} onClick={() => (selecting ? togglePick(p.id) : openViewer(p.id, ids))} onLongPress={() => startSelect(p.id)} selecting={selecting} picked={picked.has(p.id)} testId="gallery-thumb" />)}
              </div>
            </section>
          ))}

          {deleted.length > 0 && (
            <div className="card flush list mt">
              <button className="list-item" onClick={() => setTrash(!trash)} aria-expanded={trash} data-testid="trash-toggle">
                <Icon name="trash" />
                <div className="grow"><div className="title">Zuletzt gelöscht</div><div className="meta">{deleted.length} {deleted.length === 1 ? 'Foto' : 'Fotos'} · werden nach 30 Tagen endgültig gelöscht</div></div>
                <Icon name="chevron" className="chev" />
              </button>
              {trash && deleted.map((p) => <TrashRow key={p.id} photo={p} />)}
              {trash && (
                <div className="list-item">
                  {confirmPurge ? (
                    <div className="grid2 grow">
                      <button className="btn sm ghost" onClick={() => setConfirmPurge(false)}>Abbrechen</button>
                      <button className="btn sm danger" onClick={async () => { const n = deleted.length; for (const p of deleted) await purgePhoto(p.id); setConfirmPurge(false); setTrash(false); toast(n === 1 ? 'Foto endgültig gelöscht' : `${n} Fotos endgültig gelöscht`); }} data-testid="trash-purge-confirm">Endgültig löschen</button>
                    </div>
                  ) : (
                    <button className="btn sm ghost block grow" style={{ color: 'var(--danger)' }} onClick={() => setConfirmPurge(true)} data-testid="trash-purge-all"><Icon name="trash" /> Alle endgültig löschen</button>
                  )}
                </div>
              )}
            </div>
          )}

          {selecting && (
            <div className="ph-selbar" role="toolbar" aria-label="Auswahl" data-testid="select-bar">
              <button className="btn sm ghost" onClick={() => setPicked(picked.size === shown.length ? new Set() : new Set(shown.map((p) => p.id)))}>{picked.size === shown.length && shown.length > 0 ? 'Keine' : 'Alle'}</button>
              <div className="grow center small"><b className="num">{picked.size}</b> ausgewählt</div>
              {confirmDel ? (
                <button className="btn sm danger" onClick={deletePicked} data-testid="select-delete-confirm">{picked.size === 1 ? 'Foto löschen' : `${picked.size} Fotos löschen`}</button>
              ) : (
                <button className="btn sm danger" disabled={!picked.size} onClick={() => setConfirmDel(true)} data-testid="select-delete"><Icon name="trash" /> Löschen</button>
              )}
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}

function TrashRow({ photo }: { photo: ProgressPhoto }) {
  const url = usePhotoUrl(photo.id, 'thumb');
  const left = Math.max(0, 30 - Math.floor((Date.now() - (photo.deletedAt ?? Date.now())) / 86_400_000));
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="list-item" data-testid="trash-row">
      {url ? <img src={url} alt="" className="thumb-sm" /> : <span className="thumb-sm" />}
      <div className="grow">
        <div className="title">{fmtPhotoDate(photo.date)} · {poseLabel(photo.pose)}</div>
        <div className="meta">noch {left} {left === 1 ? 'Tag' : 'Tage'}</div>
      </div>
      {confirm ? (
        <button className="btn sm danger" onClick={() => { purgePhoto(photo.id); toast('Endgültig gelöscht'); }}>Wirklich löschen</button>
      ) : (
        <>
          <button className="btn sm" onClick={() => { restorePhoto(photo.id); toast('Foto wiederhergestellt'); }} data-testid="restore">Zurückholen</button>
          <button className="icon-btn" onClick={() => setConfirm(true)} aria-label="Endgültig löschen"><Icon name="x" /></button>
        </>
      )}
    </div>
  );
}

/** Galerie-Sperre: in der App Face ID / Code, im Browser ein unscharfer Vorhang */
function LockGate({ onUnlock }: { onUnlock: () => void }) {
  const s = useAppState();
  const [msg, setMsg] = useState<string | null>(null);
  const tryUnlock = async () => {
    if (!isNative()) return onUnlock();
    const r = await authenticate('Deine Fortschrittsfotos anzeigen');
    if (r === 'ok' || r === 'unavailable') onUnlock();
    else if (r === 'failed') setMsg('Das hat nicht geklappt. Versuch es noch einmal.');
  };
  useEffect(() => {
    if (isNative()) tryUnlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const last = s.photos.filter((p) => !p.deletedAt).slice(-6);
  return (
    <button className="ph-lock" onClick={tryUnlock} data-testid="gallery-lock">
      <div className="ph-lock-bg" aria-hidden="true">{last.map((p) => <LockThumb key={p.id} id={p.id} />)}</div>
      <div className="ph-lock-msg">
        <Icon name="user" size={28} />
        <b>{isNative() ? 'Mit Face ID öffnen' : 'Zum Anzeigen tippen'}</b>
        <span className="small muted">Deine Fotos sind geschützt.</span>
        {msg && <span className="small" style={{ color: 'var(--danger)' }}>{msg}</span>}
      </div>
    </button>
  );
}

function LockThumb({ id }: { id: string }) {
  const url = usePhotoUrl(id, 'thumb');
  return url ? <img src={url} alt="" /> : <span />;
}
