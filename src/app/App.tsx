import { useEffect, useState } from 'react';
import { activeWorkout, getState, useAppState } from './store';
import { TABS, navigate, useTab } from './router';
import { Icon } from '../ui/icons';
import { haptic, ToastHost } from '../ui/components/kit';
import { RestBar } from '../ui/components/RestBar';
import { TrainingScreen } from '../ui/screens/Training';
import { HistoryScreen } from '../ui/screens/History';
import { RankingScreen } from '../ui/screens/Ranking';
import { ExercisesScreen } from '../ui/screens/Exercises';
import { ProfileScreen } from '../ui/screens/Profile';
import { NutritionScreen } from '../ui/screens/Nutrition';
import { CinematicsHost } from '../ui/components/Cinematics';
import { startHealthAutoSync } from '../steps/sync';
import { isNative, pushWidgetData, setAppIcon } from '../native/bridge';
import { buildWidgetSnapshot } from '../native/widgets';
import { setSoundEnabled } from '../ui/sound';
import { Onboarding } from '../ui/screens/Onboarding';
import { CineBackground, Intro } from '../ui/components/Cinema';
import { DailyReward } from '../ui/components/DailyReward';
import { Shop } from '../ui/screens/Shop';
import { applyAppearance, logoSrc } from './appearance';

export function App({ updateReady }: { updateReady: () => boolean }) {
  const s = useAppState();
  const tab = useTab();
  const [update, setUpdate] = useState(false);
  useEffect(() => {
    if (s.ready) applyAppearance(s.wallet.theme, s.wallet.logo);
  }, [s.ready, s.wallet.theme, s.wallet.logo]);
  useEffect(() => setSoundEnabled(s.profile.sound !== false), [s.profile.sound]);
  // Native iOS-App: Home-Symbol passend zum Logo, Daten für die Widgets (leicht verzögert, damit schnelle Eingaben nicht jedes Mal rechnen)
  useEffect(() => {
    if (s.ready && isNative()) setAppIcon(s.wallet.logo);
  }, [s.ready, s.wallet.logo]);
  useEffect(() => {
    if (!s.ready || !isNative()) return;
    const t = setTimeout(() => pushWidgetData(JSON.stringify(buildWidgetSnapshot(getState()))), 1500);
    return () => clearTimeout(t);
  }, [s.ready, s.version]);
  // App-Store-Version: Schritte aus Apple Health / Health Connect automatisch übernehmen
  useEffect(() => {
    if (s.ready && isNative()) startHealthAutoSync();
  }, [s.ready]);
  useEffect(() => {
    const on = () => setUpdate(updateReady());
    window.addEventListener('liftrank:update', on);
    return () => window.removeEventListener('liftrank:update', on);
  }, [updateReady]);

  if (!s.ready) return (<><CineBackground /><Intro logo={logoSrc(s.wallet.logo)} /></>);
  if (!s.profile.onboarded) return (<><CineBackground /><Intro logo={logoSrc(s.wallet.logo)} /><Onboarding /><ToastHost /></>);
  const active = activeWorkout(s);

  return (
    <div className="app">
      <CineBackground />
      <Intro logo={logoSrc(s.wallet.logo)} />
      <nav className="tabbar" aria-label="Hauptnavigation">
        <div className="brand"><img src={logoSrc(s.wallet.logo)} alt="" />LiftRank</div>
        {TABS.map((t) => (
          <button key={t.id} className={'tab' + (tab === t.id || (t.id === 'training' && tab === 'uebungen') ? ' active' : '')} onClick={() => { haptic(); navigate(t.id); }} aria-current={tab === t.id ? 'page' : undefined} data-testid={`tab-${t.id}`}>
            <Icon name={t.icon} />
            <span>{t.label}</span>
            {t.id === 'training' && active && tab !== 'training' && <span className="dot" aria-label="Training läuft" />}
          </button>
        ))}
      </nav>
      <main className="main">
        {s.error && <div className="banner warn"><Icon name="alert" /><div className="grow small">{s.error}</div></div>}
        {update && (
          <div className="banner">
            <Icon name="spark" />
            <div className="grow small"><b>Update verfügbar.</b> Neu laden, um die neue Version zu nutzen.</div>
            <button className="btn sm primary" onClick={() => window.dispatchEvent(new Event('liftrank:apply'))}>Neu laden</button>
          </div>
        )}
        {tab === 'training' && <TrainingScreen />}
        {tab === 'ernaehrung' && <NutritionScreen />}
        {tab === 'verlauf' && <HistoryScreen />}
        {tab === 'ranking' && <RankingScreen />}
        {tab === 'uebungen' && <ExercisesScreen />}
        {tab === 'profil' && <ProfileScreen />}
      </main>
      <RestBar />
      <DailyReward />
      <Shop />
      <CinematicsHost />
      <ToastHost />
    </div>
  );
}
