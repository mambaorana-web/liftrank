import { useCallback, useRef, useState } from 'react';
import { addBodyweight, buildBackupWithPhotos, deleteBodyweight, deleteMeasurement, saveMeasurement, type Measurement, getState, markBackupDone, parseBackup, resetAll, restoreBackup, setsCsv, updateEquipment, updateProfile, useAppState } from '../../app/store';
import { ageAt } from '../../ranking/engine';
import { STANDARDS_VERSION } from '../../ranking/standards';
import { fmtDate, fmtKg, todayStr } from '../format';
import { Icon } from '../icons';
import { Field, NumberField, Sheet, Switch, toast } from '../components/kit';
import { LineChart } from '../components/LineChart';
import { ComparisonToggle, RankingInfo } from './Ranking';
import { EquipmentSettings } from './ExerciseDetail';
import { InstallGuide, isInstalled } from './Onboarding';
import { CoinPill, openShop } from '../components/Coins';
import { AvatarSheet } from '../components/Avatar';
import { useOverview } from '../../app/hooks';
import { myCardView } from '../../social/view';
import { ProfileCard } from '../social/ProfileCard';
import { ProfileEditor } from '../social/ProfileEditor';
import { openFriends } from '../social/Friends';
import { Flame, flameStage } from '../components/Flame';
import { navigate } from '../../app/router';
import { play, setSoundEnabled } from '../sound';

export { saveFile } from '../share';
import { SignatureCard } from '../components/Expiry';
import { GymMusicSettings } from '../components/GymMusic';
import { PhotoSettingsCard } from './Photos';
import { isNative, notificationPermission, scheduleRestEnd } from '../../native/bridge';
import { saveFile } from '../share';

export function ProfileScreen() {
  const s = useAppState();
  const p = s.profile;
  const [bwDate, setBwDate] = useState(todayStr());
  const [bwKg, setBwKg] = useState<number | null>(p.bodyweightKg ?? null);
  const [info, setInfo] = useState(false);
  const [devices, setDevices] = useState(false);
  const [install, setInstall] = useState(false);
  const [avatar, setAvatar] = useState(false);
  const closeAvatar = useCallback(() => setAvatar(false), []);
  const [editor, setEditor] = useState(false);
  const closeEditor = useCallback(() => setEditor(false), []);
  const ov = useOverview();
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingImport, setPendingImport] = useState<ReturnType<typeof parseBackup> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const age = ageAt(p.birthDate, Date.now());
  const bws = s.bodyweights.filter((b) => !b.deletedAt);
  const pts = bws.map((b) => ({ x: new Date(b.date + 'T12:00:00').getTime(), y: b.kg }));
  const avg = pts.map((pt) => {
    const win = pts.filter((q) => q.x <= pt.x && q.x > pt.x - 7 * 86_400_000);
    return { x: pt.x, y: win.reduce((a, q) => a + q.y, 0) / win.length };
  });

  const doExport = async () => {
    const ok = await saveFile(`liftrank-backup-${todayStr()}.json`, JSON.stringify(await buildBackupWithPhotos()), 'application/json');
    if (ok) {
      markBackupDone();
      toast('Backup erstellt');
    }
  };

  return (
    <div className="screen">
      <div className="header">
        <div>
          <h1>Profil</h1>
          <div className="sub">{age != null ? `${age} Jahre` : 'Alter nicht gesetzt'}{p.bodyweightKg ? ` · ${fmtKg(p.bodyweightKg)} kg` : ''}</div>
        </div>
        <CoinPill />
      </div>
      <ProfileCard view={myCardView(s, ov)} onAvatar={() => setAvatar(true)} />
      <div className="grid2 mt">
        <button className="btn" onClick={() => setEditor(true)} data-testid="open-profile-editor"><Icon name="edit" /> Profil bearbeiten</button>
        <button className="btn" onClick={() => openFriends()} data-testid="open-friends"><Icon name="user" /> Freunde</button>
      </div>
      <AvatarSheet open={avatar} onClose={closeAvatar} />
      <ProfileEditor open={editor} onClose={closeEditor} />

      <div className="section-title">Coins & Streak</div>
      <div className="card">
        <div className="grid3">
          <div className="kpi"><div className="v row" style={{ gap: 6 }}>{s.wallet.streak}<Flame value={s.wallet.streak} size={22} /></div><div className="l">Login-Streak · {flameStage(s.wallet.streak).name}</div></div>
          <div className="kpi"><div className="v">{s.wallet.bestStreak}</div><div className="l">Beste Streak</div></div>
          <div className="kpi"><div className="v">{s.wallet.freezes}</div><div className="l">Streak-Schutz</div></div>
        </div>
        <button className="btn primary block mt" onClick={() => openShop()} data-testid="open-shop">Coin-Shop öffnen</button>
      </div>

      <div className="section-title">Vergleich</div>
      <ComparisonToggle />
      <button className="btn ghost sm mt" onClick={() => setInfo(true)}><Icon name="info" /> Wie wird verglichen?</button>

      <div className="section-title">Körpergewicht</div>
      <div className="card">
        <div className="grid2">
          <Field label="Datum">
            <input className="input" type="date" value={bwDate} max={todayStr()} onChange={(e) => setBwDate(e.target.value)} />
          </Field>
          <div className="field">
            <span>Gewicht (kg)</span>
            <input className="input num" inputMode="decimal" placeholder="z. B. 72,5" value={bwKg == null ? '' : String(bwKg).replace('.', ',')} onChange={(e) => { const n = Number(e.target.value.replace(',', '.')); setBwKg(e.target.value === '' ? null : Number.isFinite(n) ? n : bwKg); }} />
          </div>
        </div>
        <button
          className="btn primary block mt"
          onClick={() => {
            if (!bwKg || bwKg < 30 || bwKg > 250) return toast('Bitte ein Gewicht zwischen 30 und 250 kg eingeben');
            addBodyweight(bwDate, bwKg);
            toast('Körpergewicht gespeichert');
          }}
        >
          <Icon name="scale" /> Eintragen
        </button>
        {pts.length > 0 && (
          <div className="mt2">
            <LineChart series={[{ points: pts, color: '#8fb4ff', area: true }, { points: avg, color: 'var(--gold-2)', dashed: true }]} yFormat={(v) => fmtKg(v, 1)} />
            <div className="row small muted" style={{ gap: 14, justifyContent: 'center' }}>
              <span><i style={{ display: 'inline-block', width: 10, height: 3, background: '#8fb4ff', verticalAlign: 'middle' }} /> Messwert</span>
              <span><i style={{ display: 'inline-block', width: 10, height: 3, background: 'var(--gold-2)', verticalAlign: 'middle' }} /> 7-Tage-Schnitt</span>
            </div>
          </div>
        )}
        {bws.length > 0 && (
          <div className="list mt">
            {[...bws].reverse().slice(0, 5).map((b) => (
              <div key={b.id} className="spread small" style={{ padding: '8px 0', borderTop: '1px solid var(--line)' }}>
                <span>{fmtDate(new Date(b.date + 'T12:00:00').getTime())}</span>
                <span className="row"><b>{fmtKg(b.kg)} kg</b><button className="icon-btn" style={{ width: 34, height: 34 }} aria-label="Eintrag löschen" onClick={() => deleteBodyweight(b.id)}><Icon name="trash" size={16} /></button></span>
              </div>
            ))}
          </div>
        )}
      </div>

      <Measurements />

      <div className="section-title">Über dich</div>
      <div className="card stack">
        <Field label="Geburtsdatum" hint="Für den Altersvergleich. Unter 20 Jahren wird mit Jugendlichen verglichen.">
          <input className="input" type="date" value={p.birthDate ?? ''} onChange={(e) => updateProfile({ birthDate: e.target.value || undefined })} />
        </Field>
        <div className="field">
          <span>Altersgruppe im Vergleich</span>
          <NumberField value={p.ageGroup} step={1} min={13} max={19} onChange={(v) => updateProfile({ ageGroup: Math.round(v ?? 17) })} ariaLabel="Altersgruppe" />
        </div>
        <div className="field">
          <span>Körpergröße (cm)</span>
          <NumberField value={p.heightCm ?? null} step={1} min={120} max={230} onChange={(v) => updateProfile({ heightCm: v ?? undefined })} ariaLabel="Körpergröße" />
        </div>
      </div>

      <div className="section-title">Training</div>
      <div className="card stack">
        <div className="field">
          <span>Pausentimer (Sekunden)</span>
          <NumberField value={p.restSeconds} step={15} min={15} max={600} onChange={(v) => updateProfile({ restSeconds: Math.round(v ?? 120) })} ariaLabel="Pausendauer" />
        </div>
        <div className="field">
          <span>Streak-Ziel (Trainings pro Woche)</span>
          <NumberField value={p.streakTarget} step={1} min={1} max={7} onChange={(v) => updateProfile({ streakTarget: Math.round(v ?? 2) })} ariaLabel="Streak-Ziel" />
        </div>
        <Switch on={p.celebrateRankUps} onChange={(v) => updateProfile({ celebrateRankUps: v })} label="Animation bei Rang-Aufstieg" />
        <Switch on={p.sound !== false} onChange={(v) => { setSoundEnabled(v); updateProfile({ sound: v }); if (v) play('success'); }} label="Töne" />
        {isNative() && (
          <Switch
            on={p.restNotify !== false}
            onChange={async (v) => {
              updateProfile({ restNotify: v });
              if (!v) return scheduleRestEnd(null);
              const perm = await notificationPermission(true);
              if (perm === 'denied') toast('Mitteilungen sind aus – in den iPhone-Einstellungen → LiftRank → Mitteilungen erlauben');
              else if (perm === 'granted') toast('Du bekommst eine Mitteilung, wenn die Pause vorbei ist');
            }}
            label="Mitteilung, wenn die Pause vorbei ist"
            desc="Auch bei gesperrtem Bildschirm – mit Ton"
          />
        )}
        <div className="grid2">
          <button className="btn" onClick={() => setDevices(true)}><Icon name="gear" /> Geräte prüfen</button>
          <button className="btn" onClick={() => navigate('uebungen')}><Icon name="list" /> Übungen</button>
        </div>
        <button className="btn block" onClick={() => navigate('ernaehrung')}><Icon name="food" /> Ernährungsziel & Plan</button>
        <div className="tiny faint">Kalorien- und Makroziele sind Richtwerte, keine Ernährungsberatung. Bei Fragen zu Gewicht oder Essen: Eltern, Ärztin oder Arzt.</div>
      </div>

      <div className="section-title">Mein Weg</div>
      <PhotoSettingsCard />

      <div className="section-title">Gym-Musik</div>
      <GymMusicSettings />

      <div className="section-title">Daten & Backup</div>
      <SignatureCard />
      <div className="card stack">
        <div className="small muted">
          Alle Daten liegen nur auf diesem Gerät. Letztes Backup: {p.lastBackupAt ? fmtDate(p.lastBackupAt) : 'noch nie'}.
          Für iPhone ↔ PC: Backup exportieren und auf dem anderen Gerät importieren.
        </div>
        <button className="btn primary block" onClick={doExport}><Icon name="download" /> Backup exportieren</button>
        <button className="btn block" onClick={() => fileRef.current?.click()}><Icon name="upload" /> Backup importieren</button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              setPendingImport(parseBackup(await f.text()));
            } catch (err) {
              toast((err as Error).message);
            }
          }}
        />
        <button className="btn block" onClick={() => saveFile(`liftrank-saetze-${todayStr()}.csv`, setsCsv(), 'text/csv')}>CSV-Export der Sätze</button>
      </div>

      <div className="section-title">App</div>
      <div className="card flush list">
        {!isInstalled() && <button className="list-item" onClick={() => setInstall(true)}><div className="grow"><div className="title">Auf dem Gerät installieren</div><div className="meta">iPhone: Zum Home-Bildschirm · Windows: App installieren</div></div><Icon name="chevron" className="chev" /></button>}
        <button className="list-item" onClick={() => updateProfile({ onboarded: false })}><div className="grow"><div className="title">Einführung erneut zeigen</div></div><Icon name="chevron" className="chev" /></button>
        <button className="list-item" onClick={() => setInfo(true)}><div className="grow"><div className="title">Datenquellen & Methode</div><div className="meta">Strength Level, Symmetric Strength · Stand {STANDARDS_VERSION}</div></div><Icon name="chevron" className="chev" /></button>
      </div>
      <button className="btn danger block mt2" onClick={() => setConfirmReset(true)}>Alle Daten löschen</button>
      <p className="tiny faint center mt2">LiftRank · Rankings sind Schätzungen auf Basis öffentlicher, teils selbst berichteter Daten – kein Gesundheits- oder Leistungsgutachten.</p>

      <RankingInfo open={info} onClose={() => setInfo(false)} />
      <Sheet open={devices} onClose={() => setDevices(false)} title="Geräte prüfen"><DeviceCheck onDone={() => setDevices(false)} /></Sheet>
      <Sheet open={install} onClose={() => setInstall(false)} title="Installieren"><InstallGuide /></Sheet>
      <Sheet open={!!pendingImport} onClose={() => setPendingImport(null)} title="Backup importieren?">
        {pendingImport && (
          <>
            <p className="muted">
              Backup vom {fmtDate(new Date(pendingImport.exportedAt).getTime())} mit {pendingImport.data.workouts.filter((w) => !w.deletedAt).length} Trainings.
              <b style={{ color: 'var(--text)' }}> Alle aktuellen Daten auf diesem Gerät werden ersetzt.</b>
            </p>
            <button className="btn primary block" onClick={async () => { await restoreBackup(pendingImport); setPendingImport(null); toast('Backup wiederhergestellt'); }}>Ersetzen & importieren</button>
          </>
        )}
      </Sheet>
      <Sheet open={confirmReset} onClose={() => setConfirmReset(false)} title="Wirklich alles löschen?">
        <p className="muted">Trainings, Körpergewicht und Einstellungen werden von diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen – exportiere vorher ein Backup.</p>
        <button className="btn block" onClick={doExport}>Erst Backup exportieren</button>
        <button className="btn danger block mt" onClick={async () => { await resetAll(); setConfirmReset(false); toast('Alle Daten gelöscht'); }}>Endgültig löschen</button>
      </Sheet>
    </div>
  );
}

const CHECK_IDS = ['ex-smith-incline', 'ex-chest-press', 'ex-fly', 'ex-row', 'ex-lat', 'ex-pushdown', 'ex-preacher-machine'];

/** Onboarding-/Profil-Schritt „Geräte prüfen“: vorausgefüllt, ein Tipp auf „Stimmt alles“ reicht. */
export function DeviceCheck({ onDone }: { onDone?: () => void }) {
  const s = useAppState();
  const exs = CHECK_IDS.map((id) => s.exercises.find((e) => e.id === id)).filter(Boolean) as typeof s.exercises;
  return (
    <div className="stack">
      <p className="muted small" style={{ margin: 0 }}>Die Werte sind vorausgefüllt. Prüf sie beim nächsten Gym-Besuch – sie beeinflussen deine Ränge. Du kannst sie jederzeit unter Übungen → Geräte-Einstellungen ändern.</p>
      {exs.map((ex) => {
        const eq = ex.equipmentId ? s.equipment[ex.equipmentId] : undefined;
        const label = ex.id === 'ex-pushdown' ? 'Kabelturm (Pushdown, Überkopf, Bizeps-Curls)' : ex.name;
        return (
          <div key={ex.id} className="card">
            <div className="spread mb">
              <div>
                <div style={{ fontWeight: 750 }}>{label}</div>
                <div className="muted small">{eq?.brand}{eq?.model ? ' · ' + eq.model : ''}</div>
              </div>
              {eq?.confirmed && <span className="chip hoch"><Icon name="check" /> geprüft</span>}
            </div>
            {ex.id === 'ex-preacher-machine' ? (
              <div className="small muted">Hebel und Grundgewicht dieser Plate-Loaded-Maschine sind unbekannt. Falls sie sich deutlich leichter anfühlt als eine Kurzhantel-Variante, setze später in den Geräte-Einstellungen einen Kalibrierungsfaktor unter 1.</div>
            ) : (
              <EquipmentSettings ex={ex} compact />
            )}
          </div>
        );
      })}
      <button
        className="btn primary block"
        onClick={() => {
          for (const eq of Object.values(getState().equipment)) if (!eq.confirmed) updateEquipment(eq.id, { confirmed: true });
          toast('Geräte gespeichert');
          onDone?.();
        }}
      >
        <Icon name="check" /> Stimmt alles
      </button>
    </div>
  );
}

// ======================================================================== Körpermaße
const MEASURES: { key: Exclude<keyof Measurement, 'id' | 'date'>; label: string }[] = [
  { key: 'arm', label: 'Oberarm (angespannt)' },
  { key: 'brust', label: 'Brust' },
  { key: 'taille', label: 'Taille (Nabelhöhe)' },
  { key: 'huefte', label: 'Hüfte' },
  { key: 'oberschenkel', label: 'Oberschenkel' },
  { key: 'wade', label: 'Wade' },
];

function Measurements() {
  const s = useAppState();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(todayStr());
  const [v, setV] = useState<Partial<Record<(typeof MEASURES)[number]['key'], number | null>>>({});
  const list = s.measurements;
  const last = list[list.length - 1];
  const first = list[0];
  const [chart, setChart] = useState<(typeof MEASURES)[number]['key']>('arm');
  const pts = list.filter((m) => m[chart] != null).map((m) => ({ x: new Date(m.date + 'T12:00:00').getTime(), y: m[chart]! }));
  const loadDate = (d: string) => {
    setDate(d);
    const ex = list.find((m) => m.date === d);
    // Leer starten: alte Werte nur als Platzhalter, damit nichts ungemessen übernommen wird
    setV(Object.fromEntries(MEASURES.map((m) => [m.key, ex?.[m.key] ?? null])));
  };
  const start = () => {
    loadDate(todayStr());
    setOpen(true);
  };
  return (
    <>
      <div className="section-title">
        Körpermaße
        <button onClick={start} data-testid="add-measure">+ Messen</button>
      </div>
      <div className="card" data-testid="measurements">
        {!last ? (
          <div className="muted small">Miss alle 2–4 Wochen morgens Oberarm, Brust, Taille & Co. So siehst du Muskelaufbau auch dann, wenn die Waage stillsteht.</div>
        ) : (
          <>
            <div className="grid3">
              {MEASURES.filter((m) => last[m.key] != null).slice(0, 6).map((m) => {
                const d = first && first !== last && first[m.key] != null ? last[m.key]! - first[m.key]! : null;
                return (
                  <button key={m.key} className={'kpi press' + (chart === m.key ? ' on' : '')} style={{ textAlign: 'left', outline: chart === m.key ? '1px solid rgba(var(--acc-rgb),.6)' : undefined }} onClick={() => setChart(m.key)}>
                    <div className="v num">{fmtKg(last[m.key]!, 1)}</div>
                    <div className="l">{m.label.split(' ')[0]} cm{d != null && Math.abs(d) >= 0.1 ? ` · ${d > 0 ? '+' : ''}${fmtKg(d, 1)}` : ''}</div>
                  </button>
                );
              })}
            </div>
            {pts.length > 1 && <div className="mt"><LineChart series={[{ points: pts, color: 'var(--gold-2)', area: true }]} yFormat={(y) => fmtKg(y, 1)} height={140} /></div>}
            <div className="tiny muted mt">Zuletzt gemessen am {fmtDate(new Date(last.date + 'T12:00:00').getTime())} · {list.length} Messung{list.length === 1 ? '' : 'en'}</div>
          </>
        )}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Körpermaße eintragen">
        <div className="stack">
          <Field label="Datum"><input className="input" type="date" value={date} max={todayStr()} onChange={(e) => loadDate(e.target.value)} /></Field>
          <div className="grid2">
            {MEASURES.map((m) => (
              <div key={m.key} className="field">
                <span>{m.label} (cm)</span>
                <NumberField value={v[m.key] ?? null} step={0.5} min={10} max={200} onChange={(x) => setV({ ...v, [m.key]: x })} ariaLabel={m.label} placeholder={last?.[m.key] != null ? `zuletzt ${fmtKg(last[m.key]!, 1)}` : undefined} />
              </div>
            ))}
          </div>
          <div className="tiny muted">Tipp: Maßband waagerecht, nicht einschnüren, immer an derselben Stelle und zur selben Tageszeit.</div>
          <button
            className="btn primary block"
            onClick={() => {
              const vals = Object.fromEntries(Object.entries(v).filter(([, x]) => x != null && x > 0));
              if (!Object.keys(vals).length) return toast('Mindestens ein Maß eintragen');
              saveMeasurement({ id: crypto.randomUUID?.() ?? String(Date.now()), date, ...vals });
              setOpen(false);
              toast('Maße gespeichert');
            }}
          >
            <Icon name="ruler" /> Speichern
          </button>
          {list.some((m) => m.date === date) && (
            <button className="btn danger block" onClick={() => { const m = list.find((x) => x.date === date); if (m) deleteMeasurement(m.id); setOpen(false); toast('Messung gelöscht'); }}>
              <Icon name="trash" /> Messung vom {fmtDate(new Date(date + 'T12:00:00').getTime())} löschen
            </button>
          )}
        </div>
      </Sheet>
    </>
  );
}
