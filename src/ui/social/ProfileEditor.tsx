/**
 * Profil gestalten (Auftrag §2.2): Live-Vorschau oben, Reiter Banner · Rahmen · Effekt · Name · Abzeichen · Vitrine · Texte.
 * Ausprobieren ist gratis; gespeichert wird nur, was dir gehört oder freigeschaltet ist.
 */
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { buyItem, cosmeticCtx, equipCosmetic, updateSocial, useAppState } from '../../app/store';
import { useOverview } from '../../app/hooks';
import { decodeImage } from '../../photos/process';
import { computeBadges, badge as badgeDef } from '../../social/badges';
import { defaultSocial, LIMITS } from '../../social/card';
import { cosmeticKey, cosmeticsOf, isUnlocked, unlockProgress, type CosmeticCtx } from '../../social/cosmetics';
import { myCardView } from '../../social/view';
import type { CosmeticDef, CosmeticKind, EquippedCosmetics, ProfileCardView, SocialProfile } from '../../social/types';
import { tierFor } from '../../ranking/tiers';
import { Avatar } from '../components/Avatar';
import { Camera, cameraAvailable } from '../components/Camera';
import { CoinIcon } from '../components/Coins';
import { haptic, Sheet, toast } from '../components/kit';
import { RankBadge } from '../components/RankBadge';
import { fmtDateLong, fmtKg } from '../format';
import { Icon } from '../icons';
import { AvatarFrame, BadgeIcon, Banner, ProfileEffect, StyledName, useInView } from './Cosmetics';
import { ProfileCard } from './ProfileCard';
import '../social.css';

type Tab = 'banner' | 'frame' | 'effect' | 'nameStyle' | 'badges' | 'showcase' | 'texts';
const TABS: { id: Tab; label: string }[] = [
  { id: 'banner', label: 'Banner' },
  { id: 'frame', label: 'Rahmen' },
  { id: 'effect', label: 'Effekt' },
  { id: 'nameStyle', label: 'Name' },
  { id: 'badges', label: 'Abzeichen' },
  { id: 'showcase', label: 'Vitrine' },
  { id: 'texts', label: 'Texte & Farben' },
];
const KIND_LABEL: Record<CosmeticKind, string> = { banner: 'Banner', frame: 'Rahmen', effect: 'Effekt', nameStyle: 'Namensstil' };

/** Farbpaare für die Karte – Ausgangspunkte, frei änderbar */
const SWATCHES: [string, string][] = [
  ['#2a3470', '#4a2350'],
  ['#0f5a46', '#1b2f4a'],
  ['#6b1a2a', '#2a1440'],
  ['#1a4f7a', '#3d1f6b'],
  ['#5a4a20', '#2b1631'],
  ['#2b2f3a', '#101420'],
];

export const BANNER_W = 1280;
export const BANNER_H = 512;

/** Zustand eines Cosmetics für Anzeige und Knöpfe */
export function cosmeticState(def: CosmeticDef, ctx: CosmeticCtx, equipped: EquippedCosmetics, overallElo: number | null) {
  const unlocked = isUnlocked(def, ctx);
  const isOn = equipped[def.kind] === def.id;
  return { unlocked, isOn, buyable: !unlocked && def.price != null && def.price > 0, condition: unlockProgress(def, ctx, overallElo) };
}

export function useCosmeticCtx(): { ctx: CosmeticCtx; overallElo: number | null } {
  const s = useAppState();
  const ov = useOverview();
  return useMemo(() => ({ ctx: cosmeticCtx(s, ov.overall?.tier.index ?? -1), overallElo: ov.overall?.elo ?? null }), [s, ov]);
}

/** Kleines Vorschaubild eines Cosmetics (Editor-Kacheln, Shop) */
export function CosmeticThumb({ def, colors, customBanner, name }: { def: CosmeticDef; colors: [string, string]; customBanner?: string; name: string }) {
  if (def.kind === 'banner') {
    return (
      <div className="pe-thumb">
        {def.id === 'custom' && !customBanner ? (
          <div className="center small muted" style={{ padding: 8 }}><Icon name="upload" size={20} /><div>Eigenes Bild</div></div>
        ) : (
          <Banner id={def.id} customBanner={customBanner} colors={colors} />
        )}
      </div>
    );
  }
  if (def.kind === 'frame') {
    return (
      <div className="pe-thumb sq" style={{ background: `linear-gradient(160deg, ${colors[0]}, ${colors[1]})` }}>
        <AvatarFrame id={def.id} size={52}><Avatar size={52} /></AvatarFrame>
      </div>
    );
  }
  if (def.kind === 'effect') {
    return (
      <div className="pe-thumb sq" style={{ background: `linear-gradient(160deg, ${colors[0]}, #0b0e22)` }}>
        <ProfileEffect id={def.id} />
        {def.id === 'kein' && <span className="small muted">Ruhig</span>}
      </div>
    );
  }
  return (
    <div className="pe-thumb sq" style={{ background: 'rgba(9,12,25,.6)' }}>
      <span style={{ fontFamily: 'var(--serif)', fontSize: 22, fontWeight: 600, padding: '0 6px', textAlign: 'center' }}><StyledName id={def.id}>{name || 'Dein Name'}</StyledName></span>
    </div>
  );
}

/** Kaufbestätigung – gleicher Ablauf wie im Coin-Shop */
export function CosmeticBuySheet({ def, onClose, onBought }: { def: CosmeticDef | null; onClose: () => void; onBought?: (d: CosmeticDef) => void }) {
  const s = useAppState();
  const w = s.wallet;
  const sp = s.profile.social ?? defaultSocial(s.profile);
  const price = def?.price ?? 0;
  return (
    <Sheet open={!!def} onClose={onClose} title={def ? `${def.name} kaufen?` : ''}>
      {def && (
        <div className="stack" data-testid="cosmetic-buy">
          <div className="pe-item" style={{ cursor: 'default' }}>
            <CosmeticThumb def={def} colors={sp.cardColors} customBanner={sp.customBanner} name={sp.displayName} />
            <div className="muted small">{KIND_LABEL[def.kind]} · {def.desc}</div>
          </div>
          {w.coins >= price ? (
            <p className="muted" style={{ margin: 0 }}>
              Für <b style={{ color: 'var(--text)' }}>{price} Coins</b>. Danach hast du noch {w.coins - price} Coins. Gekauftes bleibt dir für immer.
            </p>
          ) : (
            <p className="muted" style={{ margin: 0 }}>Dir fehlen noch <b style={{ color: 'var(--text)' }}>{price - w.coins} Coins</b>. Mit deiner Streak sammelst du jeden Tag mindestens 10.</p>
          )}
          <button
            className="btn primary block"
            disabled={w.coins < price}
            data-testid="confirm-buy"
            onClick={() => {
              const r = buyItem(cosmeticKey(def));
              if (!r.ok) return toast(r.reason);
              haptic('success', 'unlock');
              toast(`${def.name} freigeschaltet`);
              onBought?.(def);
              onClose();
            }}
          >
            <Icon name="check" /> Für {price} Coins kaufen
          </button>
        </div>
      )}
    </Sheet>
  );
}

// ---------------------------------------------------------------- eigenes Banner zuschneiden (5:2)

function BannerCrop({ img, onCancel, onSave }: { img: HTMLCanvasElement | HTMLImageElement | ImageBitmap; onCancel: () => void; onSave: (url: string) => void }) {
  const iw = 'naturalWidth' in img ? img.naturalWidth : img.width;
  const ih = 'naturalHeight' in img ? img.naturalHeight : img.height;
  const AR = 5 / 2;
  const [c, setC] = useState({ cx: 0.5, cy: 0.5, z: 1 });
  const view = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  // größtes 5:2-Rechteck, durch Zoom verkleinert
  const baseW = Math.min(iw, ih * AR);
  const w = baseW / c.z / iw;
  const h = baseW / AR / c.z / ih;
  const cx = Math.min(Math.max(c.cx, w / 2), 1 - w / 2);
  const cy = Math.min(Math.max(c.cy, h / 2), 1 - h / 2);
  const r = { x: cx - w / 2, y: cy - h / 2, w, h };
  const previewUrl = useMemo(() => {
    const k = Math.min(1, 1400 / Math.max(iw, ih));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(iw * k));
    cv.height = Math.max(1, Math.round(ih * k));
    cv.getContext('2d')!.drawImage(img as CanvasImageSource, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', 0.86);
  }, [img, iw, ih]);
  const down = (e: RPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, cx, cy };
  };
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = view.current;
    if (!d || !el) return;
    const { width, height } = el.getBoundingClientRect();
    setC((o) => ({ ...o, cx: d.cx - ((e.clientX - d.x) / width) * r.w, cy: d.cy - ((e.clientY - d.y) / height) * r.h }));
  };
  const save = () => {
    const out = document.createElement('canvas');
    out.width = BANNER_W;
    out.height = BANNER_H;
    const ctx = out.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img as CanvasImageSource, r.x * iw, r.y * ih, r.w * iw, r.h * ih, 0, 0, BANNER_W, BANNER_H);
    onSave(out.toDataURL('image/jpeg', 0.84));
  };
  const dw = 100 / r.w;
  const dh = 100 / r.h;
  return (
    <div className="stack" data-testid="banner-crop">
      <div ref={view} className="pe-crop" onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}
        onWheel={(e) => setC((o) => ({ ...o, z: Math.min(4, Math.max(1, o.z * (e.deltaY < 0 ? 1.08 : 0.93))) }))} aria-label="Bild verschieben">
        <img src={previewUrl} alt="" draggable={false} style={{ width: `${dw}%`, height: `${dh}%`, left: `${-r.x * dw}%`, top: `${-r.y * dh}%` }} />
      </div>
      <label className="pe-range"><span>Zoom</span><input type="range" min={1} max={4} step={0.01} value={c.z} onChange={(e) => setC((o) => ({ ...o, z: Number(e.target.value) }))} /></label>
      <div className="grid2">
        <button className="btn" onClick={onCancel}>Abbrechen</button>
        <button className="btn primary" onClick={save} data-testid="banner-crop-save">Übernehmen</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Editor

export function ProfileEditor({ open, onClose, startTab = 'banner' }: { open: boolean; onClose: () => void; startTab?: Tab }) {
  const s = useAppState();
  const ov = useOverview();
  const { ctx, overallElo } = useCosmeticCtx();
  const sp: SocialProfile = s.profile.social ?? defaultSocial(s.profile);
  const [tab, setTab] = useState<Tab>(startTab);
  const [draft, setDraft] = useState<SocialProfile>(sp);
  const [buy, setBuy] = useState<CosmeticDef | null>(null);
  const [cropImg, setCropImg] = useState<HTMLCanvasElement | HTMLImageElement | ImageBitmap | null>(null);
  const [camera, setCamera] = useState(false);
  const libRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pickBanner, setPickBanner] = useState(false);
  const fullRef = useRef<HTMLDivElement>(null);
  const fullVisible = useInView(fullRef, 0.35);

  useEffect(() => {
    if (!open) return;
    setDraft(s.profile.social ?? defaultSocial(s.profile));
    setTab(startTab);
    setCropImg(null);
    setCamera(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const base = myCardView(s, ov);
  const earned = computeBadges({ workouts: s.workouts, bestStreak: Math.max(s.wallet.bestStreak ?? 0, s.wallet.streak ?? 0), bestOverall: ov.overall ? { tierIndex: ov.overall.tier.index, date: Date.now() } : null, knownDates: sp.badgeDates });
  const chosenBadges = draft.badges.length ? earned.filter((b) => draft.badges.includes(b.id)) : earned;
  const ranked = s.exercises.filter((e) => !e.archived && ov.exercises[e.id]);
  const view: ProfileCardView = {
    ...base,
    displayName: draft.displayName || base.displayName,
    status: draft.status,
    about: draft.about,
    cardColors: draft.cardColors,
    customBanner: draft.customBanner,
    badges: chosenBadges.slice(0, 6),
    showcase: draft.showcase
      .map((id) => {
        const ex = s.exercises.find((e) => e.id === id);
        const r = ov.exercises[id];
        return ex && r ? { name: ex.name, weight: r.best.weight, reps: r.best.reps, elo: r.elo } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x != null),
  };

  const kindTab = tab === 'banner' || tab === 'frame' || tab === 'effect' || tab === 'nameStyle' ? (tab as CosmeticKind) : null;
  const selDef = kindTab ? cosmeticsOf(kindTab).find((d) => d.id === draft.equipped[kindTab]) : undefined;
  const selState = selDef ? cosmeticState(selDef, ctx, sp.equipped, overallElo) : null;
  const notOwned = (['banner', 'frame', 'effect', 'nameStyle'] as const)
    .map((k) => cosmeticsOf(k).find((d) => d.id === draft.equipped[k]))
    .filter((d): d is CosmeticDef => !!d && !isUnlocked(d, ctx));

  const tryOn = (def: CosmeticDef) => {
    if (def.kind === 'banner' && def.id === 'custom' && !draft.customBanner) {
      setPickBanner(true);
      return;
    }
    haptic();
    setDraft((d) => ({ ...d, equipped: { ...d.equipped, [def.kind]: def.id } }));
  };

  const save = () => {
    const eq = { ...sp.equipped };
    for (const k of ['banner', 'frame', 'effect', 'nameStyle'] as const) {
      const def = cosmeticsOf(k).find((d) => d.id === draft.equipped[k]);
      if (def && isUnlocked(def, ctx)) eq[k] = def.id;
    }
    updateSocial({
      displayName: draft.displayName.trim(),
      status: draft.status.trim(),
      about: draft.about.trim(),
      cardColors: draft.cardColors,
      customBanner: draft.customBanner,
      badges: draft.badges,
      showcase: draft.showcase,
      equipped: eq,
    });
    // equipCosmetic prüft Rang-Freischaltungen noch einmal gegen den aktuellen Gesamtrang
    for (const k of ['banner', 'frame', 'effect', 'nameStyle'] as const) if (eq[k] !== sp.equipped[k]) equipCosmetic(k, eq[k]);
    haptic('success');
    toast(notOwned.length ? `Gespeichert – ${notOwned.map((d) => d.name).join(', ')} nur ausprobiert (nicht freigeschaltet)` : 'Profil gespeichert');
    onClose();
  };

  const loadBlob = async (b: Blob | null | undefined) => {
    if (!b) return;
    try {
      setCropImg((await decodeImage(b)) as HTMLCanvasElement);
      setPickBanner(false);
    } catch {
      toast('Dieses Bild kann nicht geöffnet werden. Versuch ein JPEG oder PNG.');
    }
  };

  const toggleBadge = (id: string) => {
    setDraft((d) => {
      const cur = d.badges.length ? d.badges : earned.slice(0, 6).map((b) => b.id);
      const has = cur.includes(id);
      if (!has && cur.length >= 6) {
        toast('Höchstens 6 Abzeichen – nimm erst eins raus');
        return d;
      }
      return { ...d, badges: has ? cur.filter((x) => x !== id) : [...cur, id] };
    });
  };
  const toggleShow = (id: string) => {
    setDraft((d) => {
      const has = d.showcase.includes(id);
      if (!has && d.showcase.length >= 3) {
        toast('Höchstens 3 Übungen in der Vitrine');
        return d;
      }
      return { ...d, showcase: has ? d.showcase.filter((x) => x !== id) : [...d.showcase, id] };
    });
  };

  return (
    <>
      <Sheet open={open} onClose={onClose} title="Profil bearbeiten" wide tall>
        <input ref={libRef} type="file" accept="image/*" hidden data-testid="banner-library" onChange={(e) => { loadBlob(e.target.files?.[0]); e.target.value = ''; }} />
        <input ref={fileRef} type="file" accept="image/*,.heic,.heif" hidden data-testid="banner-file" onChange={(e) => { loadBlob(e.target.files?.[0]); e.target.value = ''; }} />

        {camera ? (
          <Camera ghostId={null} onShot={(frame) => { setCropImg(frame); setCamera(false); }} onFallback={() => { setCamera(false); libRef.current?.click(); }} onCancel={() => setCamera(false)} />
        ) : cropImg ? (
          <BannerCrop
            img={cropImg}
            onCancel={() => setCropImg(null)}
            onSave={(url) => {
              setDraft((d) => ({ ...d, customBanner: url, equipped: { ...d.equipped, banner: 'custom' } }));
              setCropImg(null);
              toast('Banner-Bild übernommen – „Speichern“ nicht vergessen');
            }}
          />
        ) : (
          <>
            <div className="pe-preview" data-testid="editor-preview" ref={fullRef}>
              <ProfileCard view={view} preview={draft.equipped} />
            </div>
            <div className="pe-sticky">
              {!fullVisible && (
                <div className="pe-mini" data-testid="editor-mini-preview">
                  <ProfileCard view={view} preview={draft.equipped} size="mini" />
                </div>
              )}
              <div className="pe-tabs" role="tablist" aria-label="Bereich">
                {TABS.map((t) => (
                  <button key={t.id} role="tab" aria-selected={tab === t.id} className="pe-tab" onClick={() => setTab(t.id)} data-testid={`pe-tab-${t.id}`}>{t.label}</button>
                ))}
              </div>
            </div>

            {kindTab && (
              <div className="pe-grid" data-testid={`pe-grid-${kindTab}`}>
                {cosmeticsOf(kindTab).map((def) => {
                  const st = cosmeticState(def, ctx, sp.equipped, overallElo);
                  const sel = draft.equipped[kindTab] === def.id;
                  return (
                    <button key={def.id} className={'pe-item' + (sel ? ' sel' : '')} onClick={() => tryOn(def)} aria-pressed={sel} data-testid={`pe-${kindTab}-${def.id}`}>
                      <CosmeticThumb def={def} colors={draft.cardColors} customBanner={draft.customBanner} name={draft.displayName} />
                      <b>{def.name}</b>
                      {st.isOn ? (
                        <span className="pe-state on"><Icon name="check" size={13} /> Ausgerüstet</span>
                      ) : st.unlocked ? (
                        <span className="pe-state">{def.price === 0 ? 'Gratis' : def.unlock ? 'Freigeschaltet' : 'Gehört dir'}</span>
                      ) : st.buyable ? (
                        <span className="pe-state"><CoinIcon size={14} /> {def.price}</span>
                      ) : (
                        <span className="pe-state lock">🔒 {st.condition}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {tab === 'banner' && (
              <div className="row mt" style={{ gap: 8, flexWrap: 'wrap' }}>
                <button className="btn sm" onClick={() => setPickBanner(true)} data-testid="banner-own"><Icon name="upload" size={16} /> {draft.customBanner ? 'Anderes eigenes Bild' : 'Eigenes Bild wählen'}</button>
                {draft.customBanner && <button className="btn ghost sm" onClick={() => setDraft((d) => ({ ...d, customBanner: undefined, equipped: { ...d.equipped, banner: d.equipped.banner === 'custom' ? 'monaco' : d.equipped.banner } }))}>Eigenes Bild entfernen</button>}
                <div className="tiny faint" style={{ width: '100%' }}>Fotos aus „Mein Weg“ bleiben privat und stehen hier nicht zur Wahl.</div>
              </div>
            )}

            {tab === 'badges' && (
              <div className="stack" data-testid="pe-badges">
                <p className="muted small" style={{ margin: 0 }}>Abzeichen verdienst du mit Rängen, Serien und Trainings. Wähle bis zu 6 für deine Karte – ohne Auswahl zeigt die Karte die neuesten.</p>
                {earned.length === 0 && <div className="card muted small">Noch keine Abzeichen. Dein erstes gibt es nach 10 Trainings, einer 7-Tage-Serie oder dem ersten Gesamtrang.</div>}
                {earned.map((b) => {
                  const on = (draft.badges.length ? draft.badges : earned.slice(0, 6).map((x) => x.id)).includes(b.id);
                  const def = badgeDef(b.id);
                  return (
                    <button key={b.id} className={'pe-pick' + (on ? ' sel' : '')} onClick={() => toggleBadge(b.id)} aria-pressed={on} data-testid={`pe-badge-${b.id}`}>
                      <BadgeIcon id={b.id} size={36} />
                      <div className="grow"><div>{def?.name ?? b.id}</div><div className="meta">{def?.desc} · seit {fmtDateLong(b.date)}</div></div>
                      <span className="pe-check">{on && <Icon name="check" size={14} stroke={3} />}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === 'showcase' && (
              <div className="stack" data-testid="pe-showcase">
                <p className="muted small" style={{ margin: 0 }}>Bis zu 3 Übungen, auf die du stolz bist. Sie erscheinen mit Rang und Bestsatz auf deiner Karte.</p>
                {ranked.length === 0 && <div className="card muted small">Sobald du eine Übung trainiert hast, kannst du sie hier zeigen.</div>}
                {ranked.map((e) => {
                  const r = ov.exercises[e.id];
                  const on = draft.showcase.includes(e.id);
                  return (
                    <button key={e.id} className={'pe-pick' + (on ? ' sel' : '')} onClick={() => toggleShow(e.id)} aria-pressed={on} data-testid={`pe-show-${e.id}`}>
                      <RankBadge elo={r.elo} size={36} />
                      <div className="grow"><div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.name}</div><div className="meta">{tierFor(r.elo).label} · {fmtKg(r.best.weight)} kg × {r.best.reps}</div></div>
                      <span className="pe-check">{on && <span className="num" style={{ fontSize: 13, fontWeight: 700 }}>{draft.showcase.indexOf(e.id) + 1}</span>}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === 'texts' && (
              <div className="stack" data-testid="pe-texts">
                <label className="field">
                  <span>Anzeigename</span>
                  <input className="input" value={draft.displayName} maxLength={LIMITS.name} onChange={(e) => setDraft((d) => ({ ...d, displayName: e.target.value }))} data-testid="pe-name" placeholder="So sehen dich Freunde" />
                  <div className="pe-count">{draft.displayName.length}/{LIMITS.name}</div>
                </label>
                <label className="field">
                  <span>Status</span>
                  <input className="input" value={draft.status} maxLength={LIMITS.status} onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value }))} data-testid="pe-status" placeholder="z. B. Push-Day 💪" />
                  <div className="pe-count">{draft.status.length}/{LIMITS.status}</div>
                </label>
                <label className="field">
                  <span>Über mich</span>
                  <textarea className="input" rows={3} value={draft.about} maxLength={LIMITS.about} onChange={(e) => setDraft((d) => ({ ...d, about: e.target.value }))} data-testid="pe-about" placeholder="Was trainierst du gerade, was ist dein Ziel?" style={{ resize: 'vertical', minHeight: 88 }} />
                  <div className="pe-count">{draft.about.length}/{LIMITS.about}</div>
                </label>
                <div className="field">
                  <span>Kartenfarben</span>
                  <div className="pe-colors">
                    <label className="pe-color"><input type="color" value={draft.cardColors[0]} onChange={(e) => setDraft((d) => ({ ...d, cardColors: [e.target.value, d.cardColors[1]] }))} aria-label="Erste Kartenfarbe" data-testid="pe-color-a" /> Oben</label>
                    <label className="pe-color"><input type="color" value={draft.cardColors[1]} onChange={(e) => setDraft((d) => ({ ...d, cardColors: [d.cardColors[0], e.target.value] }))} aria-label="Zweite Kartenfarbe" /> Unten</label>
                  </div>
                  <div className="pe-swatches">
                    {SWATCHES.map((sw, i) => (
                      <button key={i} className="pe-swatch" style={{ background: `linear-gradient(160deg, ${sw[0]}, ${sw[1]})` }} onClick={() => setDraft((d) => ({ ...d, cardColors: sw }))} aria-label={`Farbpaar ${i + 1}`} />
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="pe-actions">
              {selDef && selState && !selState.unlocked && (
                selState.buyable ? (
                  <button className="btn block" onClick={() => setBuy(selDef)} data-testid="pe-buy">
                    {selDef.name} kaufen · <CoinIcon size={16} /> {selDef.price} <span className="muted small">(du hast {s.wallet.coins})</span>
                  </button>
                ) : (
                  <div className="small muted center">🔒 {selState.condition}</div>
                )
              )}
              <button className="btn primary block" onClick={save} data-testid="pe-save"><Icon name="check" /> Speichern</button>
            </div>
          </>
        )}
      </Sheet>

      <Sheet open={pickBanner} onClose={() => setPickBanner(false)} title="Eigenes Banner">
        <div className="list card flush" data-testid="banner-menu">
          <button className="list-item" onClick={() => { setPickBanner(false); if (cameraAvailable()) setCamera(true); else libRef.current?.click(); }}><div className="grow"><div className="title">Foto aufnehmen</div><div className="meta">Direkt mit der Kamera</div></div><Icon name="chevron" className="chev" /></button>
          <button className="list-item" onClick={() => libRef.current?.click()} data-testid="banner-pick-library"><div className="grow"><div className="title">Aus der Mediathek</div><div className="meta">Ein Bild aus deinen Fotos</div></div><Icon name="chevron" className="chev" /></button>
          <button className="list-item" onClick={() => fileRef.current?.click()}><div className="grow"><div className="title">Bild hochladen</div><div className="meta">Aus Dateien, iCloud oder vom PC</div></div><Icon name="chevron" className="chev" /></button>
        </div>
        <div className="tiny faint center mt">Das Bild wird auf das Banner-Format 5:2 zugeschnitten. Mit Freunden teilst du es nur, wenn du das beim Teilen einschaltest.</div>
      </Sheet>

      <CosmeticBuySheet
        def={buy}
        onClose={() => setBuy(null)}
        onBought={(d) => {
          // direkt ausrüsten, die Vorschau bleibt auf dem gekauften Teil
          equipCosmetic(d.kind, d.id);
          setDraft((x) => ({ ...x, equipped: { ...x.equipped, [d.kind]: d.id } }));
        }}
      />
    </>
  );
}
