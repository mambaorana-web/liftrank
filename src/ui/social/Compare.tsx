/**
 * Freundes-Vergleich: Kopf „Du vs. Freund“, Muskelgruppen (Balken + Radar), gemeinsame Übungen, Elo-Kurven beider
 * und Fortschritt der letzten 4 Wochen. Grundlage ist compareProfiles() im Vergleichsmodus des Betrachters.
 * Ton: sportlich-freundlich, nie herabsetzend.
 */
import { useMemo, useState } from 'react';
import { myFriendCard, useAppState } from '../../app/store';
import { compareProfiles, historyFor, type CompareScope, type ExerciseComparison } from '../../social/compare';
import type { FriendCard } from '../../social/types';
import { tierFor } from '../../ranking/tiers';
import { RankBadge } from '../components/RankBadge';
import { LineChart } from '../components/LineChart';
import { Segmented } from '../components/kit';
import { Icon } from '../icons';
import { fmtInt, fmtKg } from '../format';
import { AvatarFrame, StyledName } from './Cosmetics';
import { RadarChart } from './RadarChart';
import { friendLabel, initials, pairColors, relTime } from './bits';
import './friends.css';

const DAY = 86_400_000;
type Period = '4w' | '3m' | '6m';
const PERIOD_DAYS: Record<Period, number> = { '4w': 28, '3m': 91, '6m': 182 };

function Face({ src, name, frame, size }: { src?: string; name: string; frame: string; size: number }) {
  return (
    <AvatarFrame id={frame} size={size}>
      {src ? (
        <img src={src} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%', display: 'block' }} />
      ) : (
        <span style={{ width: '100%', height: '100%', borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'var(--surface-3)', color: 'var(--gold-2)', fontFamily: 'var(--serif)', fontSize: size * 0.4 }}>{initials(name)}</span>
      )}
    </AvatarFrame>
  );
}

export function verdict(diff: number | null, friendName: string): { text: string; strong?: string; rest?: string } {
  if (diff == null) return { text: 'Für den Gesamtvergleich fehlen noch Daten – nach ein paar Trainings geht’s los.' };
  const d = Math.abs(Math.round(diff));
  if (d === 0) return { text: 'Gleichstand – wer legt als Nächstes nach?' };
  if (diff > 0) return { text: 'Du liegst ', strong: `${d} Elo`, rest: d < 60 ? ' vorne – knapp, bleib dran!' : ' vorne.' };
  return { text: d < 60 ? `Knapp! ${friendName} liegt ` : `${friendName} liegt `, strong: `${d} Elo`, rest: d < 60 ? ' vor dir.' : ' vorne – dein nächster PR holt auf.' };
}

export function Compare({ id }: { id: string }) {
  const s = useAppState();
  const mode = s.profile.comparisonMode;
  const f = (s.friends ?? []).find((x) => x.id === id);
  const me = useMemo(() => myFriendCard(), [s.workouts, s.exercises, s.equipment, s.bodyweights, s.profile, s.wallet.streak]);
  const cmp = useMemo(() => (f ? compareProfiles(me, f.card, mode) : null), [me, f, mode]);
  if (!f || !cmp) return <div className="muted small center" style={{ padding: 30 }}>Dieser Freund ist nicht mehr in deiner Liste.</div>;
  const fr = f.card;
  const name = friendLabel(f);
  const col = pairColors(me, fr);
  const v = verdict(cmp.overall.diff, name);
  const lc = cmp.leadCount;
  const myName = s.profile.social?.displayName || me.displayName || 'Du';

  return (
    <div className="stack" data-testid="compare" style={{ gap: 14 }}>
      {/* Kopf */}
      <div className="cmp-head" style={{ ['--c-me' as string]: col.me, ['--c-fr' as string]: col.friend }}>
        <Side card={me} name="Du" avatar={s.profile.avatar} elo={cmp.overall.me} color={col.me} testId="cmp-me" fullName={myName} />
        <span className="cmp-vs" aria-hidden="true">vs</span>
        <Side card={fr} name={name} avatar={fr.avatar} elo={cmp.overall.friend} color={col.friend} testId="cmp-friend" fullName={name} />
      </div>
      <div className="cmp-verdict" data-testid="cmp-verdict">
        {v.text}
        {v.strong && <b>{v.strong}</b>}
        {v.rest}
        <div className="fr-note" style={{ marginTop: 4 }}>
          {mode === 'age' ? 'Vergleich: Altersgruppe' : 'Vergleich: alle Männer'} · Stand {name}: {relTime(fr.updatedAt)}
        </div>
      </div>

      {/* Muskelgruppen */}
      <div className="section-title" style={{ margin: '10px 4px 0' }}>Muskelgruppen</div>
      <div className="card">
        <Legend me={col.me} friend={col.friend} friendName={name} />
        <RadarChart
          axes={cmp.muscles.map((m) => ({ id: m.id, label: m.label }))}
          series={[
            { label: 'Du', color: col.me, values: Object.fromEntries(cmp.muscles.map((m) => [m.id, m.me])) },
            { label: name, color: col.friend, values: Object.fromEntries(cmp.muscles.map((m) => [m.id, m.friend])) },
          ]}
        />
        <div className="cmp-bars mt" data-testid="cmp-bars">
          {cmp.muscles.map((m) => {
            const none = m.me == null && m.friend == null;
            return (
              <div key={m.id} className={'cmp-bar' + (none ? ' nodata' : '')} data-testid={`cmp-muscle-${m.id}`}>
                <span className="lb">{m.label}</span>
                {none ? (
                  <span className="none">keine Daten</span>
                ) : (
                  <span className="tracks">
                    <Track v={m.me} color={col.me} who="Du" />
                    <Track v={m.friend} color={col.friend} who={name} />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Übungen */}
      <div className="section-title" style={{ margin: '10px 4px 0' }}>Übungen</div>
      <div className="muted small" style={{ margin: '-4px 4px 2px' }} data-testid="cmp-lead">
        {lc.total === 0 ? 'Noch keine gemeinsamen Übungen – sobald ihr dieselbe Übung trainiert, erscheint sie hier.' : lc.me >= lc.friend ? `Du führst in ${lc.me} von ${lc.total} ${lc.total === 1 ? 'Übung' : 'Übungen'}.` : `${name} führt in ${lc.friend} von ${lc.total} ${lc.total === 1 ? 'Übung' : 'Übungen'} – du in ${lc.me}.`}
      </div>
      {lc.total > 0 && (
        <div className="card flush" data-testid="cmp-exercises">
          {cmp.exercises.map((e) => (
            <ExerciseRow key={e.key} e={e} me={col.me} friend={col.friend} />
          ))}
        </div>
      )}

      {/* Kurven */}
      <div className="section-title" style={{ margin: '10px 4px 0' }}>Elo-Verlauf</div>
      <Curves me={me} friend={fr} name={name} colors={col} exercises={cmp.exercises} muscles={cmp.muscles} />

      {/* Fortschritt */}
      <div className="section-title" style={{ margin: '10px 4px 0' }}>Letzte 4 Wochen</div>
      <div className="cmp-stats" data-testid="cmp-progress">
        <Stat k="Elo-Zuwachs" a={cmp.progress4w.me} b={cmp.progress4w.friend} fmt={(x) => (x > 0 ? `+${x}` : String(x))} colors={col} names={['Du', name]} />
        <Stat k="Trainings (4 Wochen)" a={cmp.stats.me.workouts4w} b={cmp.stats.friend.workouts4w} colors={col} names={['Du', name]} />
        <Stat k="Serie" a={cmp.stats.me.streak} b={cmp.stats.friend.streak} fmt={(x) => `${x} ${x === 1 ? 'Tag' : 'Tage'}`} colors={col} names={['Du', name]} />
        <Stat k="Bewegt gesamt" a={cmp.stats.me.tonnes} b={cmp.stats.friend.tonnes} fmt={(x) => `${fmtKg(x, 1)} t`} colors={col} names={['Du', name]} />
        <Stat k="Trainings gesamt" a={cmp.stats.me.workouts} b={cmp.stats.friend.workouts} colors={col} names={['Du', name]} />
        <Stat k="Dabei seit" a={cmp.stats.me.memberSince} b={cmp.stats.friend.memberSince} fmt={(x) => new Date(x).toLocaleDateString('de-DE', { month: 'short', year: '2-digit' })} colors={col} names={['Du', name]} noLead />
      </div>
      <p className="fr-note" style={{ textAlign: 'center', margin: '4px 0 0' }}>Die Werte von {name} stammen von {name} selbst und werden nicht geprüft.</p>
    </div>
  );
}

function Side({ card, name, fullName, avatar, elo, color, testId }: { card: FriendCard; name: string; fullName: string; avatar?: string; elo: number | null; color: string; testId: string }) {
  const t = elo != null ? tierFor(elo) : null;
  return (
    <div className="cmp-side" data-testid={testId}>
      <Face src={avatar} name={fullName} frame={card.equipped.frame} size={64} />
      <span className="nm">
        <StyledName id={card.equipped.nameStyle}>{name}</StyledName>
      </span>
      <span className="elo num" style={{ color }} data-testid={`${testId}-elo`}>
        {elo ?? '–'}
      </span>
      <span className="tier">
        {t ? (
          <>
            <RankBadge elo={elo!} size={22} /> {t.label}
          </>
        ) : (
          'Noch kein Rang'
        )}
      </span>
    </div>
  );
}

function Legend({ me, friend, friendName }: { me: string; friend: string; friendName: string }) {
  return (
    <div className="row" style={{ gap: 16, justifyContent: 'center', fontSize: 13.5, color: 'var(--text-2)', marginBottom: 4 }}>
      <span className="row" style={{ gap: 6 }}>
        <i className="cmp-dot" style={{ background: me }} /> Du
      </span>
      <span className="row" style={{ gap: 6 }}>
        <i className="cmp-dot" style={{ background: friend }} /> {friendName}
      </span>
    </div>
  );
}

function Track({ v, color, who }: { v: number | null; color: string; who: string }) {
  return (
    <span className="cmp-trow" role="img" aria-label={`${who}: ${v == null ? 'keine Daten' : `${v} Elo`}`}>
      <span className="cmp-track">{v != null && <i style={{ width: `${Math.max(3, Math.min(100, (v / 2000) * 100))}%`, background: color }} />}</span>
      <b>{v ?? '–'}</b>
    </span>
  );
}

function ExerciseRow({ e, me, friend }: { e: ExerciseComparison; me: string; friend: string }) {
  const cell = (x: ExerciseComparison['me'], elo: number | null, lead: boolean, color: string, right?: boolean) => (
    <span className={'cell' + (right ? ' r' : '')}>
      <b className={lead ? 'cmp-lead' : undefined}>
        {!right && <i className="cmp-dot" style={{ background: color }} />}
        {fmtKg(x.weight)} kg × {x.reps}
        {lead && <Icon name="check" size={15} stroke={3} />}
        {right && <i className="cmp-dot" style={{ background: color }} />}
      </b>
      <span>{elo != null ? `${elo} Elo · ${tierFor(elo).label}` : 'kein Rang'}</span>
      <span>1RM ≈ {fmtKg(x.e1rm, 0)} kg</span>
    </span>
  );
  return (
    <div className="cmp-ex" data-testid="cmp-ex-row">
      <span className="name">
        <span>{e.name}</span>
        {e.leader === 'tie' && <span className="mid">Gleichstand</span>}
      </span>
      {cell(e.me, e.meElo, e.leader === 'me', me)}
      <span className="mid" aria-hidden="true">vs</span>
      {cell(e.friend, e.friendElo, e.leader === 'friend', friend, true)}
    </div>
  );
}

function Stat({ k, a, b, fmt = (x) => fmtInt(x), colors, names, noLead }: { k: string; a: number | null | undefined; b: number | null | undefined; fmt?: (x: number) => string; colors: { me: string; friend: string }; names: [string, string]; noLead?: boolean }) {
  const lead = !noLead && a != null && b != null && a !== b ? (a > b ? 'me' : 'friend') : null;
  return (
    <div className="cmp-stat">
      <div className="k">{k}</div>
      <div className="v">
        <span className={lead === 'me' ? 'lead' : undefined} aria-label={`${names[0]}: ${a == null ? 'keine Daten' : fmt(a)}`}>
          <i className="cmp-dot" style={{ background: colors.me }} />
          {a == null ? '–' : fmt(a)}
        </span>
        <span className={lead === 'friend' ? 'lead' : undefined} aria-label={`${names[1]}: ${b == null ? 'keine Daten' : fmt(b)}`}>
          <i className="cmp-dot" style={{ background: colors.friend }} />
          {b == null ? '–' : fmt(b)}
        </span>
      </div>
    </div>
  );
}

function Curves({ me, friend, name, colors, exercises, muscles }: { me: FriendCard; friend: FriendCard; name: string; colors: { me: string; friend: string }; exercises: ExerciseComparison[]; muscles: { id: string; label: string; me: number | null; friend: number | null }[] }) {
  const s = useAppState();
  const mode = s.profile.comparisonMode;
  const [scope, setScope] = useState('overall');
  const [period, setPeriod] = useState<Period>('3m');
  const sc: CompareScope = scope === 'overall' ? { kind: 'overall' } : scope.startsWith('g:') ? { kind: 'group', id: scope.slice(2) } : { kind: 'exercise', key: scope.slice(2) };
  const h = useMemo(() => historyFor(me, friend, mode, sc), [me, friend, mode, scope]);
  const end = Math.max(me.updatedAt, friend.updatedAt, ...h.me.map((p) => p.t), ...h.friend.map((p) => p.t));
  const start = end - PERIOD_DAYS[period] * DAY;
  const pts = (arr: { t: number; elo: number }[]) => arr.filter((p) => p.t >= start).map((p) => ({ x: p.t, y: p.elo }));
  const a = pts(h.me);
  const b = pts(h.friend);
  return (
    <div className="card" data-testid="cmp-curves">
      <div className="fr-controls">
        <select className="fr-select" value={scope} onChange={(e) => setScope(e.target.value)} aria-label="Kurve für" data-testid="cmp-curve-scope">
          <option value="overall">Gesamt-Elo</option>
          <optgroup label="Muskelgruppen">
            {muscles
              .filter((m) => m.me != null || m.friend != null)
              .map((m) => (
                <option key={m.id} value={`g:${m.id}`}>
                  {m.label}
                </option>
              ))}
          </optgroup>
          {exercises.length > 0 && (
            <optgroup label="Gemeinsame Übungen">
              {exercises.map((e) => (
                <option key={e.key} value={`e:${e.key}`}>
                  {e.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
        <Segmented<Period>
          label="Zeitraum"
          value={period}
          onChange={setPeriod}
          options={[
            { value: '4w', label: '4 Wochen' },
            { value: '3m', label: '3 Monate' },
            { value: '6m', label: '6 Monate' },
          ]}
        />
      </div>
      <LineChart
        series={[
          { points: a, color: colors.me, label: 'Du', area: true },
          { points: b, color: colors.friend, label: name },
        ]}
        legend
        xRange={[start, end]}
        height={190}
        emptyText="Für diesen Zeitraum gibt es noch keinen Verlauf."
      />
    </div>
  );
}
