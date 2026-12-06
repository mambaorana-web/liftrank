/**
 * Profilkarte – dieselbe Karte für dich und für Freunde (Auftrag §2.1).
 * Banner · Avatar mit Rahmen · Name im Namensstil · Freundescode · Status · Abzeichen · Über mich · Rang-Vitrine · Kennzahlen.
 * Profileffekte liegen über der ganzen Karte. Außerhalb des Bildschirms pausieren alle Animationen.
 */
import { useRef, useState } from 'react';
import { tierFor } from '../../ranking/tiers';
import { badge as badgeDef } from '../../social/badges';
import type { EquippedCosmetics, ProfileCardView } from '../../social/types';
import { Avatar } from '../components/Avatar';
import { Sheet, toast } from '../components/kit';
import { RankBadge } from '../components/RankBadge';
import { fmtDateLong, fmtKg } from '../format';
import { Icon } from '../icons';
import { AvatarFrame, BadgeIcon, Banner, ProfileEffect, StyledName, useInView } from './Cosmetics';
import '../social.css';

export function relTime(ts: number, now = Date.now()): string {
  const d = Math.max(0, now - ts);
  const min = Math.round(d / 60_000);
  if (min < 2) return 'gerade eben';
  if (min < 60) return `vor ${min} Minuten`;
  const h = Math.round(min / 60);
  if (h < 24) return h === 1 ? 'vor 1 Stunde' : `vor ${h} Stunden`;
  const days = Math.round(h / 24);
  if (days < 30) return days === 1 ? 'gestern' : `vor ${days} Tagen`;
  const months = Math.round(days / 30);
  return months === 1 ? 'vor 1 Monat' : `vor ${months} Monaten`;
}

const CopyIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5" /><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8" /></svg>
);

function memberSince(ts: number): string {
  return new Date(ts).toLocaleDateString('de-DE', { month: 'short', year: 'numeric' });
}

function PlainAvatar({ src, name, size }: { src?: string; name: string; size: number }) {
  const initial = name.trim().charAt(0).toUpperCase();
  return (
    <span className="avatar" style={{ width: size, height: size }} aria-hidden="true">
      {src ? <img src={src} alt="" draggable={false} /> : initial ? <span className="av-initial" style={{ fontSize: size * 0.42 }}>{initial}</span> : <Icon name="user" size={Math.round(size * 0.42)} />}
    </span>
  );
}

export interface ProfileCardProps {
  view: ProfileCardView;
  size?: 'full' | 'mini';
  /** zeigt „Bearbeiten“ an der eigenen Karte */
  onEdit?: () => void;
  /** Vorschau im Editor/Shop: überschreibt einzelne ausgerüstete Teile, ohne zu speichern */
  preview?: Partial<EquippedCosmetics>;
  /** nur eigene Karte: Antippen des Avatars öffnet „Profilbild ändern“ */
  onAvatar?: () => void;
}

export function ProfileCard({ view, size = 'full', onEdit, preview, onAvatar }: ProfileCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref);
  const [badgeOpen, setBadgeOpen] = useState<{ id: string; date: number } | null>(null);
  const eq: EquippedCosmetics = { ...view.equipped, ...preview };
  const mini = size === 'mini';
  const avSize = mini ? 52 : 92;
  const name = view.displayName.trim() || (view.isMe ? 'Dein Name' : 'Unbekannt');
  const tier = view.overallElo != null ? tierFor(view.overallElo) : null;
  const style = { ['--pc-a' as string]: view.cardColors[0], ['--pc-b' as string]: view.cardColors[1] };

  const avatar =
    view.isMe && onAvatar ? (
      <Avatar size={avSize} onClick={onAvatar} label={view.avatar ? 'Profilbild ändern' : 'Profilbild hinzufügen'} />
    ) : (
      <PlainAvatar src={view.avatar} name={name} size={avSize} />
    );

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(view.friendId);
      toast('Freundescode kopiert');
    } catch {
      toast(`Dein Freundescode: ${view.friendId}`);
    }
  };

  if (mini) {
    return (
      <div ref={ref} className={'pcard mini' + (visible ? '' : ' sc-paused')} style={style} data-testid="profile-card-mini">
        <Banner id={eq.banner} customBanner={view.customBanner} colors={view.cardColors} />
        <ProfileEffect key={eq.effect} id={eq.effect} />
        <div className="pc-body">
          <div className="pc-head">
            <AvatarFrame id={eq.frame} size={avSize}>{avatar}</AvatarFrame>
            <div className="pc-mini-text">
              <div className="pc-name"><StyledName id={eq.nameStyle}>{name}</StyledName></div>
              <div className="pc-mini-meta">
                {tier ? <><RankBadge info={tier} size={20} /> {tier.label} · <span className="num">{view.overallElo}</span> Elo</> : 'Noch kein Gesamtrang'}
              </div>
            </div>
          </div>
          {view.updatedAt != null && !view.isMe && <div className="pc-stand">Stand: {relTime(view.updatedAt)}</div>}
        </div>
      </div>
    );
  }

  return (
    <div ref={ref} className={'pcard' + (visible ? '' : ' sc-paused')} style={style} data-testid="profile-card">
      <Banner id={eq.banner} customBanner={view.customBanner} colors={view.cardColors} />
      <ProfileEffect key={eq.effect} id={eq.effect} />
      <div className="pc-body">
        <div className="pc-head">
          <AvatarFrame id={eq.frame} size={avSize}>{avatar}</AvatarFrame>
          {onEdit && (
            <div className="pc-head-actions">
              <button className="pc-chip-btn" onClick={onEdit} data-testid="profile-edit"><Icon name="edit" size={16} /> Bearbeiten</button>
            </div>
          )}
        </div>
        <div className="pc-name" data-testid="pc-name"><StyledName id={eq.nameStyle}>{name}</StyledName></div>
        {view.friendId && (
          <button className="pc-id" onClick={copyId} aria-label={`Freundescode ${view.friendId} kopieren`}>
            {view.friendId} <CopyIcon />
          </button>
        )}
        {view.status.trim() && <div className="pc-status" data-testid="pc-status">{view.status}</div>}

        {view.badges.length > 0 && (
          <div className="pc-badges" data-testid="pc-badges">
            {view.badges.slice(0, 6).map((b) => (
              <button key={b.id} className="pc-badge" onClick={() => setBadgeOpen(b)} aria-label={badgeDef(b.id)?.name ?? 'Abzeichen'}>
                <BadgeIcon id={b.id} size={30} />
              </button>
            ))}
          </div>
        )}

        {view.about.trim() && (
          <div className="pc-sect">
            <div className="pc-label">Über mich</div>
            <div className="pc-about" data-testid="pc-about">{view.about}</div>
          </div>
        )}

        {view.showcase.length > 0 && (
          <div className="pc-sect">
            <div className="pc-label">Rang-Vitrine</div>
            <div className="pc-show" data-testid="pc-showcase">
              {view.showcase.slice(0, 3).map((x, i) => (
                <div key={i} className="pc-show-item">
                  {x.elo != null ? <RankBadge elo={x.elo} size={46} /> : <RankBadge unranked size={46} />}
                  <div className="n" title={x.name}>{x.name}</div>
                  <div className="v">{x.weight > 0 ? `${fmtKg(x.weight)} kg × ${x.reps}` : '–'}</div>
                  {x.elo != null && <div className="v">{tierFor(x.elo).label}</div>}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="pc-sect">
          <div className="pc-kpis">
            <div className="pc-kpi"><div className="v">{view.overallElo ?? '–'}</div><div className="l">{tier ? tier.label : 'Gesamt-Elo'}</div></div>
            <div className="pc-kpi"><div className="v">{view.workouts}</div><div className="l">Trainings</div></div>
            <div className="pc-kpi"><div className="v">{view.streak}</div><div className="l">Serie</div></div>
            <div className="pc-kpi"><div className="v" style={{ fontSize: 17, paddingTop: 4 }}>{memberSince(view.memberSince)}</div><div className="l">Dabei seit</div></div>
          </div>
          {view.updatedAt != null && !view.isMe && <div className="pc-stand">Stand: {relTime(view.updatedAt)} · Werte vom Freund selbst, nicht geprüft</div>}
        </div>
      </div>

      <Sheet open={!!badgeOpen} onClose={() => setBadgeOpen(null)} title={badgeOpen ? badgeDef(badgeOpen.id)?.name ?? 'Abzeichen' : ''}>
        {badgeOpen && (
          <div className="stack center" data-testid="badge-detail">
            <div style={{ display: 'flex', justifyContent: 'center', padding: '6px 0' }}><BadgeIcon id={badgeOpen.id} size={84} /></div>
            <p style={{ margin: 0 }}>{badgeDef(badgeOpen.id)?.desc ?? ''}</p>
            <p className="muted small" style={{ margin: 0 }}>Erreicht am {fmtDateLong(badgeOpen.date)}</p>
          </div>
        )}
      </Sheet>
    </div>
  );
}
