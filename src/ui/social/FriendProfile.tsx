/** Profil eines Freundes: seine Karte genau so, wie er sie gestaltet hat, plus „Vergleichen“, Spitzname und Entfernen. */
import { useState } from 'react';
import { removeFriend, setFriendNickname, useAppState } from '../../app/store';
import { friendCardView } from '../../social/view';
import { haptic, Sheet, toast } from '../components/kit';
import { Icon } from '../icons';
import { fmtKg } from '../format';
import { ProfileCard } from './ProfileCard';
import { friendLabel, relTime } from './bits';
import './friends.css';

export function FriendProfile({ id, onCompare, onRemoved }: { id: string; onCompare: () => void; onRemoved: () => void }) {
  const s = useAppState();
  const f = (s.friends ?? []).find((x) => x.id === id);
  const [confirm, setConfirm] = useState(false);
  const [nickOpen, setNickOpen] = useState(false);
  const [nick, setNick] = useState('');
  if (!f) return <div className="muted small center" style={{ padding: 30 }}>Dieser Freund ist nicht mehr in deiner Liste.</div>;
  const c = f.card;
  const view = friendCardView(c, s.profile.comparisonMode);
  const extra = [c.stats.age != null ? `${c.stats.age} Jahre` : null, c.stats.bodyweightKg != null ? `${fmtKg(c.stats.bodyweightKg)} kg` : null].filter(Boolean);

  return (
    <div className="stack" data-testid="friend-profile">
      <ProfileCard view={view} size="full" />
      {extra.length > 0 && (
        <div className="fr-item-meta" style={{ padding: '0 4px' }}>
          <span>{extra.join(' · ')}</span>
        </div>
      )}
      <button className="btn primary block" onClick={onCompare} data-testid="friend-compare">
        <Icon name="trophy" /> Vergleichen
      </button>
      <div className="fr-actions">
        <button
          className="btn sm"
          onClick={() => {
            setNick(f.nickname ?? '');
            setNickOpen(true);
          }}
          data-testid="friend-nick"
        >
          <Icon name="edit" /> {f.nickname ? 'Spitzname ändern' : 'Spitzname'}
        </button>
        <button className="btn sm" onClick={() => setConfirm(true)} data-testid="friend-remove">
          <Icon name="trash" /> Entfernen
        </button>
      </div>
      <p className="fr-note" style={{ margin: 0, textAlign: 'center' }} data-testid="friend-updated">Stand: {relTime(c.updatedAt)}. Aktuell bleibt die Karte, wenn {c.displayName} dir nach dem Training einen neuen Code schickt.</p>

      <Sheet open={confirm} onClose={() => setConfirm(false)} title={`${friendLabel(f)} entfernen?`}>
        <p className="muted" style={{ marginTop: 0 }}>Seine Karte wird von diesem iPhone gelöscht. Du kannst ihn jederzeit mit einem neuen Code wieder hinzufügen.</p>
        <div className="fr-actions">
          <button className="btn" onClick={() => setConfirm(false)}>Abbrechen</button>
          <button
            className="btn primary"
            data-testid="friend-remove-confirm"
            onClick={() => {
              const name = friendLabel(f);
              removeFriend(f.id);
              haptic('warn');
              toast(`${name} entfernt`);
              setConfirm(false);
              onRemoved();
            }}
          >
            Entfernen
          </button>
        </div>
      </Sheet>

      <Sheet open={nickOpen} onClose={() => setNickOpen(false)} title="Spitzname">
        <p className="muted small" style={{ marginTop: 0 }}>Nur für dich sichtbar – {c.displayName} sieht ihn nicht.</p>
        <input className="input" value={nick} maxLength={24} onChange={(e) => setNick(e.target.value)} placeholder={c.displayName} aria-label="Spitzname" data-testid="friend-nick-input" />
        <div className="fr-actions mt">
          {f.nickname ? (
            <button
              className="btn"
              onClick={() => {
                setFriendNickname(f.id, '');
                setNickOpen(false);
              }}
            >
              Entfernen
            </button>
          ) : (
            <button className="btn" onClick={() => setNickOpen(false)}>Abbrechen</button>
          )}
          <button
            className="btn primary"
            data-testid="friend-nick-save"
            onClick={() => {
              setFriendNickname(f.id, nick.trim());
              setNickOpen(false);
              haptic('success');
            }}
          >
            Speichern
          </button>
        </div>
      </Sheet>
    </div>
  );
}
