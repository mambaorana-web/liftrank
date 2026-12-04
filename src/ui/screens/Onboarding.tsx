import { useState } from 'react';
import { addBodyweight, updateProfile, useAppState } from '../../app/store';
import { ageAt } from '../../ranking/engine';
import { todayStr } from '../format';
import { Icon } from '../icons';
import { Field, NumberField } from '../components/kit';
import { DeviceCheck } from './Profile';
import { isNative } from '../../native/bridge';

export function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
export function isStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** Läuft LiftRank schon als App (iPhone-App aus AltStore/App Store oder installierte Web-App)? Dann braucht es keine Installationsanleitung. */
export function isInstalled() {
  return isNative() || isStandalone();
}

export function InstallGuide() {
  if (isStandalone()) return <div className="banner"><Icon name="check" /><div className="grow">LiftRank ist bereits installiert. 💪</div></div>;
  const ios = isIOS();
  return (
    <div className="stack">
      <div className={'card' + (ios ? ' glow' : '')}>
        <div style={{ fontWeight: 750 }}>iPhone (Safari)</div>
        <ol className="small muted" style={{ paddingLeft: 18, margin: '8px 0 0' }}>
          <li>Diese Seite in <b>Safari</b> öffnen.</li>
          <li>Unten auf <b>Teilen</b> <Icon name="share" size={14} className="faint" /> tippen.</li>
          <li><b>„Zum Home-Bildschirm“</b> wählen und bestätigen.</li>
          <li>LiftRank startet dann im Vollbild – auch offline. Wichtig: Nur so speichert iOS deine Daten dauerhaft.</li>
        </ol>
      </div>
      <div className={'card' + (!ios ? ' glow' : '')}>
        <div style={{ fontWeight: 750 }}>Windows (Edge oder Chrome)</div>
        <ol className="small muted" style={{ paddingLeft: 18, margin: '8px 0 0' }}>
          <li>In der Adressleiste auf das Symbol <b>„App installieren“</b> klicken (oder Menü ⋯ → Apps → „LiftRank installieren“).</li>
          <li>LiftRank erscheint im Startmenü und öffnet sich im eigenen Fenster.</li>
        </ol>
      </div>
      <div className="small muted">Daten zwischen iPhone und PC überträgst du über <b>Profil → Backup exportieren/importieren</b>.</div>
    </div>
  );
}

export function Onboarding() {
  const s = useAppState();
  const [step, setStep] = useState(0);
  const [birth, setBirth] = useState(s.profile.birthDate ?? '');
  const [bw, setBw] = useState<number | null>(s.profile.bodyweightKg ?? null);
  const [height, setHeight] = useState<number | null>(s.profile.heightCm ?? null);
  const installed = isInstalled();
  const steps = installed ? 3 : 4;
  const last = steps - 1;
  const next = () => setStep((x) => Math.min(steps - 1, x + 1));
  const finish = () => updateProfile({ onboarded: true });
  const age = ageAt(birth || undefined, Date.now());

  return (
    <div className="onb">
      <div className="steps">{Array.from({ length: steps }, (_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>
      <div className="body screen" key={step}>
        {step === 0 && (
          <>
            <img src="./icons/icon-192.png" alt="" className="logo-hero" />
            <h1 className="gold-text">Jeder Satz zählt für deinen Rang.</h1>
            <p className="muted" style={{ fontSize: 17 }}>LiftRank hält deine Sätze, Aufwärmsätze und dein Körpergewicht fest und macht daraus eine Elo von 0 bis 2000 – für jede Übung, jede Muskelgruppe und dich insgesamt.</p>
            <div className="stack mt2">
              {[
                ['dumbbell', 'Deine 11 Übungen sind schon angelegt.'],
                ['trophy', '1000 ist der Median, 2000 dein eigenes Ziel. Acht Stufen von Eisen bis Legende.'],
                ['download', 'Läuft offline. Deine Daten bleiben auf deinem Gerät.'],
              ].map(([i, t]) => (
                <div key={i} className="row"><span className="chip accent" style={{ padding: 8 }}><Icon name={i} size={18} /></span><span className="small">{t}</span></div>
              ))}
            </div>
          </>
        )}
        {step === 1 && (
          <>
            <h1>Über dich</h1>
            <p className="muted">Damit LiftRank dich fair vergleicht. Das Körpergewicht zählt, weil schwerere Lifter im Schnitt mehr bewegen.</p>
            <div className="stack mt2">
              <Field label="Geburtsdatum" hint={age != null ? `${age} Jahre${age < 20 ? ' – Altersvergleich mit Jugendlichen aktiv' : ''}` : undefined}>
                <input className="input" type="date" value={birth} onChange={(e) => setBirth(e.target.value)} />
              </Field>
              <div className="field">
                <span>Körpergewicht (kg)</span>
                <NumberField value={bw} step={0.5} min={30} max={250} placeholder="z. B. 70" onChange={setBw} ariaLabel="Körpergewicht" />
              </div>
              <div className="field">
                <span>Körpergröße (cm, optional)</span>
                <NumberField value={height} step={1} min={120} max={230} placeholder="z. B. 180" onChange={setHeight} ariaLabel="Körpergröße" />
              </div>
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <h1>Geräte prüfen</h1>
            <DeviceCheck onDone={step === last ? finish : next} />
          </>
        )}
        {step === 3 && !installed && (
          <>
            <h1>Fast fertig</h1>
            <p className="muted">Installiere LiftRank, damit es wie eine echte App startet und deine Daten sicher gespeichert bleiben.</p>
            <InstallGuide />
          </>
        )}
      </div>
      <div className="foot">
        {step > 0 && <button className="btn" onClick={() => setStep(step - 1)}><Icon name="back" /> Zurück</button>}
        {step === 0 && <button className="btn primary" onClick={next} data-testid="onb-next">Los geht’s</button>}
        {step === 1 && (
          <button
            className="btn primary"
            data-testid="onb-next"
            onClick={() => {
              updateProfile({ birthDate: birth || undefined, heightCm: height ?? undefined, ...(bw ? { bodyweightKg: bw } : {}) });
              if (bw && bw >= 30) addBodyweight(todayStr(), bw);
              next();
            }}
          >
            Weiter
          </button>
        )}
        {step === 2 && step < last && <button className="btn ghost" onClick={next} data-testid="onb-next">Später prüfen</button>}
        {step === 2 && step === last && <button className="btn primary" onClick={finish} data-testid="onb-finish">Zur App</button>}
        {step === 3 && <button className="btn primary" onClick={finish} data-testid="onb-finish">Zur App</button>}
      </div>
    </div>
  );
}
