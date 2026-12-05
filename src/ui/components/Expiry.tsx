import { useState } from 'react';
import { buildBackupWithPhotos, markBackupDone, useAppState } from '../../app/store';
import { scheduleExpiryReminders } from '../../native/bridge';
import { expiryState, fmtExpiry } from '../../native/expiry';
import { Icon } from '../icons';
import { saveFile } from '../share';
import { toast } from './kit';

const HOUR = 3_600_000;

export async function exportBackupNow(): Promise<void> {
  const d = new Date();
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const ok = await saveFile(`liftrank-backup-${day}.json`, JSON.stringify(await buildBackupWithPhotos()), 'application/json');
  if (ok) {
    markBackupDone();
    toast('Backup erstellt');
  }
}

const STEPS = 'PC einschalten, AltServer läuft, iPhone im selben WLAN (oder per Kabel) → AltStore öffnen → Meine Apps → „Refresh All“. Deine Daten bleiben dabei erhalten.';

/** Hinweis oben in der App, sobald die AltStore-Signatur in ≤ 2 Tagen abläuft. */
export function ExpiryBanner() {
  const s = useAppState();
  const [open, setOpen] = useState(false);
  if (s.signatureExpires == null) return null;
  const st = expiryState(s.signatureExpires);
  if (st.level === 'ok' || st.level === 'expired') return null;
  const backupToday = !!s.profile.lastBackupAt && Date.now() - s.profile.lastBackupAt < 24 * HOUR;
  return (
    <div className={'banner' + (st.level === 'urgent' ? ' warn' : '')} data-testid="expiry-banner">
      <Icon name="alert" />
      <div className="grow small">
        <b>LiftRank in AltStore erneuern</b> – {st.label} (bis {fmtExpiry(s.signatureExpires)}).
        {open ? <div className="muted" style={{ marginTop: 4 }}>{STEPS}</div> : <> <button onClick={() => setOpen(true)} style={{ background: 'none', border: 0, padding: 0, color: 'var(--gold-2)', font: 'inherit', textDecoration: 'underline', cursor: 'pointer' }}>So geht’s</button></>}
        {!backupToday && (
          <div style={{ marginTop: 8 }}>
            <button className="btn sm" onClick={exportBackupNow}><Icon name="download" /> Vorher Backup sichern</button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Karte im Profil: wie lange die App noch läuft + Erinnerungen einschalten. Nur in der AltStore-App sichtbar. */
export function SignatureCard() {
  const s = useAppState();
  if (s.signatureExpires == null) return null;
  const st = expiryState(s.signatureExpires);
  return (
    <div className="card stack" data-testid="signature-card">
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <Icon name="clock" size={22} />
        <div className="grow">
          <div style={{ fontWeight: 600 }}>App läuft bis {fmtExpiry(s.signatureExpires)}</div>
          <div className="muted small">{st.label}. Danach öffnet sich LiftRank erst wieder, wenn du sie in AltStore erneuerst – gelöscht wird nichts.</div>
        </div>
      </div>
      <div className="tiny faint">{STEPS} Am einfachsten: jeden Sonntag zu Hause. Du bekommst 24 Stunden und 3 Stunden vorher eine Mitteilung.</div>
      <button
        className="btn sm block"
        onClick={async () => {
          const r = await scheduleExpiryReminders(s.signatureExpires, true);
          toast(r === 'ok' ? 'Erinnerungen sind eingeplant' : r === 'denied' ? 'Mitteilungen sind aus – in den iPhone-Einstellungen → LiftRank erlauben' : 'Erinnerungen gehen hier nicht');
        }}
      >
        <Icon name="timer" /> Erinnerungen prüfen
      </button>
    </div>
  );
}
