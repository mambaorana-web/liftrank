/**
 * Freunde (LiftRank 2.8, Auftrag docs/prompts/2026-12-06-profil-und-freunde.md §3).
 * Ein einziges Blatt mit eigener Navigation (Liste → Freund → Vergleich, dazu „Hinzufügen“ und „Meine Karte teilen“),
 * damit sich keine Blätter stapeln. Einbau: <FriendsHost /> einmal in App.tsx; öffnen mit openFriends() oder
 * window.dispatchEvent(new CustomEvent('liftrank:friends', { detail: { view } })).
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { addFriendFromCode, myFriendCard, myFriendCode, updateSocial, useAppState } from '../../app/store';
import { useOverview } from '../../app/hooks';
import { CardError, findCode } from '../../social/card';
import { exerciseKey, leaderboard } from '../../social/compare';
import { friendCardView, myCardView } from '../../social/view';
import type { FriendCard, FriendEntry } from '../../social/types';
import { isNative, nativeShareFile } from '../../native/bridge';
import { tierFor } from '../../ranking/tiers';
import { Empty, haptic, Segmented, Sheet, Switch, toast } from '../components/kit';
import { RankBadge } from '../components/RankBadge';
import { Icon } from '../icons';
import { ProfileCard } from './ProfileCard';
import { StyledName } from './Cosmetics';
import { FriendProfile } from './FriendProfile';
import { Compare } from './Compare';
import { friendLabel, MiniAvatar } from './bits';
import './friends.css';

// ---------------------------------------------------------------- Navigation
export type FriendsView = { name: 'list' } | { name: 'add'; code?: string } | { name: 'share' } | { name: 'friend'; id: string } | { name: 'compare'; id: string };

let nav: { open: boolean; stack: FriendsView[] } = { open: false, stack: [{ name: 'list' }] };
const listeners = new Set<() => void>();
function setNav(n: typeof nav) {
  nav = n;
  listeners.forEach((l) => l());
}
function useNav() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => nav,
  );
}

/** Öffnet die Freunde – optional direkt mit einer Unteransicht (z. B. { name: 'add', code }) */
export function openFriends(view?: FriendsView) {
  const stack: FriendsView[] = [{ name: 'list' }];
  if (view && view.name !== 'list') stack.push(view);
  setNav({ open: true, stack });
}
export function closeFriends() {
  setNav({ open: false, stack: [{ name: 'list' }] });
}
function push(v: FriendsView) {
  setNav({ ...nav, stack: [...nav.stack, v] });
}
function back() {
  if (nav.stack.length <= 1) return closeFriends();
  setNav({ ...nav, stack: nav.stack.slice(0, -1) });
}
/** Nach dem Hinzufügen: Liste → Freund (statt Liste → Hinzufügen → Freund) */
function replaceTop(v: FriendsView) {
  setNav({ ...nav, stack: [...nav.stack.slice(0, -1), v] });
}

if (typeof window !== 'undefined') {
  window.addEventListener('liftrank:friends', (e) => openFriends((e as CustomEvent<{ view?: FriendsView } | undefined>).detail?.view));
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

/** Code bzw. Einladungstext teilen: Teilen-Menü (Browser/App), sonst kopieren */
async function shareText(message: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const nav2 = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
  if (nav2.share) {
    try {
      await nav2.share({ text: message });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  if (isNative()) {
    const r = await nativeShareFile('liftrank-freundeskarte.txt', new TextEncoder().encode(message));
    if (r === true) return 'shared';
    if (r === 'cancelled') return 'cancelled';
  }
  return (await copyText(message)) ? 'copied' : 'failed';
}

const inviteText = (code: string) => `Füg mich in LiftRank hinzu – Freunde → „Freund hinzufügen“ → Code einfügen:\n${code}`;

// ---------------------------------------------------------------- Host
let mounted = 0;

export function FriendsHost() {
  const n = useNav();
  // Doppelte Hosts (z. B. Test-Harness + App.tsx) zeichnen nur einmal
  const [first] = useState(() => mounted++ === 0);
  useEffect(() => () => void mounted--, []);
  if (!first) return null;
  const top = n.stack[n.stack.length - 1];
  const title =
    top.name === 'list' ? 'Freunde' : top.name === 'add' ? 'Freund hinzufügen' : top.name === 'share' ? 'Meine Karte teilen' : top.name === 'compare' ? 'Vergleich' : 'Profil';
  return (
    <Sheet open={n.open} onClose={closeFriends} title={title} wide tall>
      {n.open && (
        <div data-testid="friends" data-view={top.name}>
          {n.stack.length > 1 && (
            <div className="fr-nav">
              <button className="fr-back" onClick={back} data-testid="friends-back">
                <Icon name="back" size={20} /> Zurück
              </button>
            </div>
          )}
          {top.name === 'list' && <FriendsList />}
          {top.name === 'add' && <AddFriend initial={top.code} />}
          {top.name === 'share' && <ShareCard />}
          {top.name === 'friend' && <FriendProfile id={top.id} onCompare={() => push({ name: 'compare', id: top.id })} onRemoved={back} />}
          {top.name === 'compare' && <Compare id={top.id} />}
        </div>
      )}
    </Sheet>
  );
}

// ---------------------------------------------------------------- Liste + Bestenliste
type SortKey = 'elo' | 'neu' | 'name';

function FriendsList() {
  const s = useAppState();
  const mode = s.profile.comparisonMode;
  const [sort, setSort] = useState<SortKey>('elo');
  const friends = s.friends ?? [];
  const me = useMemo(() => myFriendCard(), [s.workouts, s.exercises, s.equipment, s.bodyweights, s.profile, s.wallet.streak]);

  const sorted = useMemo(() => {
    const list = [...friends];
    const elo = (c: FriendCard) => c.overall[mode] ?? -1;
    if (sort === 'elo') list.sort((a, b) => elo(b.card) - elo(a.card));
    else if (sort === 'neu') list.sort((a, b) => b.card.updatedAt - a.card.updatedAt);
    else list.sort((a, b) => friendLabel(a).localeCompare(friendLabel(b), 'de'));
    return list;
  }, [friends, sort, mode]);

  return (
    <div className="stack">
      <div className="fr-actions">
        <button className="btn primary" onClick={() => push({ name: 'add' })} data-testid="friend-add">
          <Icon name="plus" /> Hinzufügen
        </button>
        <button className="btn" onClick={() => push({ name: 'share' })} data-testid="friend-share">
          <Icon name="share" /> Code teilen
        </button>
      </div>

      {friends.length === 0 ? (
        <div className="card">
          <Empty icon="user" title="Noch keine Freunde">
            <ol className="fr-how" style={{ textAlign: 'left' }}>
              <li>Tippe auf „Code teilen“ und schick deinen Code an einen Freund.</li>
              <li>Er schickt dir seinen Code zurück.</li>
              <li>„Hinzufügen“ → Code einfügen – fertig. Dann könnt ihr euch vergleichen.</li>
            </ol>
          </Empty>
          <p className="fr-note" style={{ textAlign: 'center', margin: '4px 0 0' }}>Ohne Konto und ohne Server: Nur wer deinen Code bekommt, sieht deine Karte.</p>
        </div>
      ) : (
        <>
          <Leaderboard me={me} friends={friends} />
          <div className="section-title" style={{ marginTop: 18 }}>
            Deine Freunde <span className="muted small" style={{ fontFamily: 'var(--font)', fontWeight: 500 }}>{friends.length}</span>
          </div>
          <Segmented<SortKey>
            label="Sortieren"
            value={sort}
            onChange={setSort}
            options={[
              { value: 'elo', label: 'Gesamt-Elo' },
              { value: 'neu', label: 'Zuletzt aktuell' },
              { value: 'name', label: 'Name' },
            ]}
          />
          <div className="fr-list" data-testid="friend-list">
            {sorted.map((f) => (
              <button key={f.id} className="fr-item" onClick={() => push({ name: 'friend', id: f.id })} data-testid={`friend-${f.id}`} aria-label={`${friendLabel(f)} öffnen`}>
                <ProfileCard view={friendCardView(f.card, mode)} size="mini" />
                {f.nickname && (
                  <div className="fr-item-meta">
                    <span>Spitzname: „{f.nickname}“</span>
                  </div>
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Leaderboard({ me, friends }: { me: FriendCard; friends: FriendEntry[] }) {
  const s = useAppState();
  const mode = s.profile.comparisonMode;
  const cards = friends.map((f) => f.card);
  const [scope, setScope] = useState<string>('overall');
  // Übungen, die mindestens ein Freund auch hat
  const options = useMemo(() => {
    const out: { key: string; name: string }[] = [];
    for (const e of me.exercises) {
      const key = exerciseKey(e);
      if (out.some((o) => o.key === key)) continue;
      if (leaderboard(me, cards, mode, { kind: 'exercise', key }).length >= 2) out.push({ key, name: e.name });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name, 'de'));
  }, [me, cards, mode]);
  const rows = leaderboard(me, cards, mode, scope === 'overall' ? { kind: 'overall' } : { kind: 'exercise', key: scope });
  const byId = new Map(cards.map((c) => [c.friendId, c]));
  const nick = new Map(friends.map((f) => [f.card.friendId, f.nickname]));
  return (
    <div className="card flush fr-board" data-testid="leaderboard">
      <div className="fr-board-head">
        <h3>Bestenliste</h3>
        <select className="fr-select" value={scope} onChange={(e) => setScope(e.target.value)} aria-label="Bestenliste für" data-testid="leaderboard-scope">
          <option value="overall">Gesamt-Elo</option>
          {options.map((o) => (
            <option key={o.key} value={o.key}>
              {o.name}
            </option>
          ))}
        </select>
      </div>
      {rows.length === 0 && <div className="muted small" style={{ padding: '6px 16px 14px' }}>Noch keine Werte – nach den ersten Trainings erscheint hier eure Rangliste.</div>}
      {rows.map((r) => {
        const c = r.isMe ? me : byId.get(r.friendId);
        const nm = r.isMe ? 'Du' : nick.get(r.friendId) || r.name;
        return (
          <div key={r.friendId} className={'fr-rank' + (r.isMe ? ' me' : '') + (r.rank === 1 ? ' top' : '')} data-testid={r.isMe ? 'leader-me' : 'leader-row'}>
            <span className="pos">{r.rank}</span>
            <MiniAvatar src={r.isMe ? s.profile.avatar : c?.avatar} name={r.isMe ? (s.profile.social?.displayName ?? 'Du') : r.name} ring={c?.cardColors[0]} />
            <span className="who">
              <b>{c ? <StyledName id={c.equipped.nameStyle}>{nm}</StyledName> : nm}</b>
              <span>{tierFor(r.elo).label}</span>
            </span>
            <span className="val">
              <RankBadge elo={r.elo} size={26} />
              {r.elo}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- Hinzufügen
function AddFriend({ initial }: { initial?: string }) {
  const [text, setText] = useState(initial ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const canPaste = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText;

  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      const code = findCode(t);
      if (code) {
        setText(code);
        setError(null);
        haptic('tap');
      } else setError('In der Zwischenablage ist kein LiftRank-Code. Kopiere den ganzen Code (er beginnt mit „LRF1:“).');
    } catch {
      setError('Kein Zugriff auf die Zwischenablage – füge den Code einfach mit langem Drücken ins Feld ein.');
    }
  };

  const submit = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await addFriendFromCode(text);
      if (r.status === 'own') {
        setError('Das ist dein eigener Code – schick ihn an Freunde, damit sie dich hinzufügen.');
        haptic('warn');
      } else if (r.entry) {
        haptic('success');
        toast(r.status === 'updated' ? `${friendLabel(r.entry)} aktualisiert` : `${r.entry.card.displayName} hinzugefügt`);
        replaceTop({ name: 'friend', id: r.entry.id });
      }
    } catch (e) {
      haptic('warn');
      setError(e instanceof CardError ? e.message : 'Der Code ist unvollständig oder beschädigt.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <p className="fr-note" style={{ margin: 0 }}>Dein Freund tippt in LiftRank auf Freunde → „Code teilen“ und schickt dir den Code. Füge ihn hier ein. Ein neuerer Code desselben Freundes aktualisiert seine Karte.</p>
      <textarea
        className="fr-code"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setError(null);
        }}
        placeholder="LRF1:…"
        aria-label="Freundescode"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        data-testid="friend-code-input"
      />
      {error && (
        <div className="fr-error" role="alert" data-testid="friend-code-error">
          <Icon name="alert" size={18} /> <span>{error}</span>
        </div>
      )}
      <div className="fr-actions">
        {canPaste && (
          <button className="btn" onClick={paste} data-testid="paste-code">
            <Icon name="download" /> Einfügen
          </button>
        )}
        <button className="btn primary" onClick={submit} disabled={!text.trim() || busy} data-testid="add-friend-submit" style={canPaste ? undefined : { gridColumn: '1 / -1' }}>
          <Icon name="check" /> {busy ? 'Prüfe …' : 'Hinzufügen'}
        </button>
      </div>
      <p className="fr-note" style={{ margin: 0 }}>Die Werte stammen vom Freund selbst und werden nicht geprüft.</p>
    </div>
  );
}

// ---------------------------------------------------------------- Teilen
function ShareCard() {
  const s = useAppState();
  const social = s.profile.social;
  const share = social?.share ?? { avatar: false, banner: false, bodyweight: false, age: false };
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ov = useOverview();
  const view = myCardView(s, ov);
  const hasAvatar = !!s.profile.avatar;
  const hasBanner = social?.equipped.banner === 'custom' && !!social.customBanner;

  // Schalter ändern → alter Code passt nicht mehr
  const toggle = (k: keyof typeof share, v: boolean) => {
    updateSocial({ share: { ...share, [k]: v } });
    setCode(null);
  };

  const make = async () => {
    setBusy(true);
    try {
      const c = await myFriendCode();
      setCode(c);
      haptic('success');
      return c;
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Code konnte nicht erstellt werden');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const doShare = async () => {
    const c = code ?? (await make());
    if (!c) return;
    const r = await shareText(inviteText(c));
    if (r === 'copied') toast('Code kopiert – füg ihn in WhatsApp oder Nachrichten ein');
    else if (r === 'failed') toast('Teilen ging nicht – markiere den Code und kopiere ihn');
  };
  const doCopy = async () => {
    const c = code ?? (await make());
    if (!c) return;
    toast((await copyText(c)) ? 'Code kopiert' : 'Kopieren ging nicht – markiere den Code von Hand');
  };

  const kb = code ? Math.max(1, Math.round(new Blob([code]).size / 1024)) : null;

  return (
    <div className="stack">
      <ProfileCard view={view} size="mini" />
      <div className="card stack" style={{ gap: 4 }}>
        <div className="small muted" style={{ marginBottom: 4 }}>Immer dabei: Name, Status, Gestaltung, Abzeichen, Ränge, Bestsätze und Elo-Verlauf. Nie dabei: Fortschrittsfotos, Ernährung, Geburtsdatum.</div>
        <Switch on={share.avatar && hasAvatar} onChange={(v) => toggle('avatar', v)} label="Profilbild mitschicken" desc={hasAvatar ? 'Verkleinert auf 128 px' : 'Du hast noch kein Profilbild'} />
        <Switch on={share.banner && hasBanner} onChange={(v) => toggle('banner', v)} label="Eigenes Banner-Bild mitschicken" desc={hasBanner ? 'Verkleinert, ohne Ortsdaten' : 'Nur bei eigenem Banner-Bild'} />
        <Switch on={share.bodyweight} onChange={(v) => toggle('bodyweight', v)} label="Körpergewicht zeigen" />
        <Switch on={share.age} onChange={(v) => toggle('age', v)} label="Alter zeigen" desc="Nur die Zahl, nie das Geburtsdatum" />
      </div>
      {code && (
        <div className="stack" style={{ gap: 6 }}>
          <textarea className="fr-code" readOnly value={code} aria-label="Dein Freundescode" data-testid="my-code" onFocus={(e) => e.currentTarget.select()} />
          <div className="fr-note">
            {kb} KB · Freundes-ID <b style={{ color: 'var(--text-2)' }}>{social?.friendId}</b>
          </div>
        </div>
      )}
      <div className="fr-actions">
        <button className="btn" onClick={doCopy} disabled={busy} data-testid="copy-code">
          <Icon name="list" /> Kopieren
        </button>
        <button className="btn primary" onClick={doShare} disabled={busy} data-testid="share-code">
          <Icon name="share" /> {busy ? 'Erstelle …' : 'Teilen'}
        </button>
      </div>
      {!code && (
        <button className="btn sm" onClick={make} disabled={busy} data-testid="make-code" style={{ alignSelf: 'center' }}>
          Code anzeigen
        </button>
      )}
      <p className="fr-note" style={{ margin: 0 }}>Nach neuen Trainings einfach neu teilen – dein Freund fügt den neuen Code ein und sieht deinen aktuellen Stand.</p>
    </div>
  );
}
