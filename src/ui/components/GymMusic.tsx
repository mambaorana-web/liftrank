/**
 * „Gym-Musik“: öffnet die eigene YouTube-Music-Playlist in der YouTube-Music-App.
 *
 * YouTube Music hat keine Schnittstelle zum Abspielen oder Steuern aus anderen Apps – deshalb kein eingebetteter
 * Player, sondern ein Sprung in die echte App. Mit Premium läuft die Musik im Hintergrund weiter, während man in
 * LiftRank Sätze einträgt. LiftRank-Töne legen sich „ambient“ darüber (siehe audioSession.ts) statt sie anzuhalten.
 */
import { useState } from 'react';
import { getState, updateProfile, useAppState } from '../../app/store';
import { openExternal } from '../../native/bridge';
import { normalizeYtMusicUrl } from '../../native/music';
import { haptic, Sheet, Switch, toast } from './kit';

export function NoteIcon({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18V5l11-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="17" cy="16" r="3" />
    </svg>
  );
}

async function openPlaylist(url: string, quiet = false) {
  const r = await openExternal(url);
  if (quiet) return r;
  if (r === 'app') toast('YouTube Music geöffnet – komm einfach zurück zu LiftRank, die Musik läuft weiter');
  else if (r === 'browser') toast('Im Browser geöffnet. Mit installierter YouTube-Music-App springt der Link direkt dorthin.');
  else toast('Konnte YouTube Music nicht öffnen. Prüf den Link unter Profil → Gym-Musik.');
  return r;
}

/** Beim Trainingsstart aufrufen (im Klick-Handler): öffnet die Playlist, wenn „Beim Trainingsstart öffnen“ an ist. */
export function maybeAutoOpenMusic(): void {
  const p = getState().profile;
  if (p.musicAutoOpen && p.musicPlaylistUrl) void openPlaylist(p.musicPlaylistUrl);
}

function LinkSheet({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved?: (url: string) => void }) {
  const s = useAppState();
  const [text, setText] = useState(s.profile.musicPlaylistUrl ?? '');
  const [err, setErr] = useState('');
  const save = () => {
    const url = normalizeYtMusicUrl(text);
    if (!url) {
      setErr('Das ist kein YouTube-Music-Link. Kopier ihn in YouTube Music über „Teilen“ → „Link kopieren“.');
      return;
    }
    updateProfile({ musicPlaylistUrl: url });
    haptic('success');
    toast('Playlist gespeichert');
    onClose();
    onSaved?.(url);
  };
  return (
    <Sheet open={open} onClose={onClose} title="Gym-Musik">
      <p className="muted small" style={{ marginTop: 0 }}>
        Speichere einmal deine Lieblings-Playlist. Danach öffnet ein Tipp sie direkt in der YouTube-Music-App. Mit Premium läuft die Musik im Hintergrund weiter, während du hier deine Sätze einträgst.
      </p>
      <ol className="small" style={{ paddingLeft: 20, margin: '0 0 12px', lineHeight: 1.6 }}>
        <li>In YouTube Music die Playlist öffnen</li>
        <li>„Teilen“ → „Link kopieren“</li>
        <li>Hier einfügen und speichern</li>
      </ol>
      <label className="field">
        <span>Playlist-Link</span>
        <input
          className="input"
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
          placeholder="https://music.youtube.com/playlist?list=…"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setErr('');
          }}
          onKeyDown={(e) => e.key === 'Enter' && save()}
          data-testid="music-link"
        />
      </label>
      {err && <div className="banner warn mt" style={{ marginBottom: 0 }}><div className="grow small">{err}</div></div>}
      <button className="btn primary block mt" onClick={save} disabled={!text.trim()} data-testid="music-save">Speichern</button>
      <p className="tiny faint" style={{ marginBottom: 0 }}>LiftRank spielt selbst keine YouTube-Musik ab und sieht nicht, was du hörst. Lauter, leiser und nächster Song gehen wie immer über Sperrbildschirm, Kontrollzentrum oder Kopfhörer.</p>
    </Sheet>
  );
}

/** Knopf „Gym-Musik“. Ohne Playlist öffnet er das Einrichten, mit Playlist direkt YouTube Music. */
export function GymMusicButton({ className = 'btn', compact = false }: { className?: string; compact?: boolean }) {
  const s = useAppState();
  const [sheet, setSheet] = useState(false);
  const url = s.profile.musicPlaylistUrl;
  return (
    <>
      <button
        className={className}
        data-testid="gym-music"
        aria-label={url ? 'Gym-Musik in YouTube Music öffnen' : 'Gym-Musik einrichten'}
        onClick={() => {
          haptic();
          if (url) void openPlaylist(url);
          else setSheet(true);
        }}
      >
        <NoteIcon /> {compact ? 'Musik' : 'Gym-Musik'}
      </button>
      <LinkSheet open={sheet} onClose={() => setSheet(false)} onSaved={(u) => void openPlaylist(u)} />
    </>
  );
}

/** Einstellungen für das Profil: Link ändern/entfernen, automatisch beim Trainingsstart öffnen. */
export function GymMusicSettings() {
  const s = useAppState();
  const [sheet, setSheet] = useState(false);
  const url = s.profile.musicPlaylistUrl;
  return (
    <div className="card stack" data-testid="gym-music-settings">
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <span style={{ color: 'var(--gold-2)', flex: 'none' }}><NoteIcon size={22} /></span>
        <div className="grow" style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600 }}>Gym-Musik (YouTube Music)</div>
          <div className="muted small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{url ? url.replace(/^https:\/\//, '') : 'Noch keine Playlist gespeichert'}</div>
        </div>
      </div>
      {url && <Switch on={!!s.profile.musicAutoOpen} onChange={(v) => updateProfile({ musicAutoOpen: v })} label="Beim Trainingsstart öffnen" desc="Startest du ein Training, springt LiftRank kurz zu YouTube Music." />}
      <div className="grid2">
        <button className="btn sm" onClick={() => setSheet(true)}>{url ? 'Link ändern' : 'Playlist speichern'}</button>
        {url ? (
          <button className="btn sm" onClick={() => { updateProfile({ musicPlaylistUrl: undefined, musicAutoOpen: false }); toast('Playlist entfernt'); }}>Entfernen</button>
        ) : (
          <button className="btn sm" onClick={() => void openExternal('https://music.youtube.com/library/playlists')}>YouTube Music öffnen</button>
        )}
      </div>
      <LinkSheet open={sheet} onClose={() => setSheet(false)} />
    </div>
  );
}
