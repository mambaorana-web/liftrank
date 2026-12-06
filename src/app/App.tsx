import { useEffect, useState } from 'react';
import { activeWorkout, claimGift, getState, setSignatureExpires, useAppState } from './store';
import { TABS, navigate, useTab } from './router';
import { Icon } from '../ui/icons';
import { haptic, toast, ToastHost } from '../ui/components/kit';
import { RestBar } from '../ui/components/RestBar';
import { TrainingScreen } from '../ui/screens/Training';
import { HistoryScreen } from '../ui/screens/History';
import { RankingScreen } from '../ui/screens/Ranking';
import { ExercisesScreen } from '../ui/screens/Exercises';
import { ProfileScreen } from '../ui/screens/Profile';
import { NutritionScreen } from '../ui/screens/Nutrition';
import { CinematicsHost } from '../ui/components/Cinematics';
import { startHealthAutoSync } from '../steps/sync';
import { getSignatureExpiry, isNative, nativeSelfCheck, pushWidgetData, scheduleExpiryReminders, setAppIcon } from '../native/bridge';
import { buildWidgetSnapshot } from '../native/widgets';
import { play, setSoundEnabled } from '../ui/sound';
import { Onboarding } from '../ui/screens/Onboarding';
import { CineBackground, Intro } from '../ui/components/Cinema';
import { DailyReward } from '../ui/components/DailyReward';
import { Shop } from '../ui/screens/Shop';
import { applyAppearance, logoSrc } from './appearance';
import { ExpiryBanner } from '../ui/components/Expiry';
import { PhotosHost } from '../ui/screens/Photos';
import { RecapHost } from '../ui/screens/Recap';
import { FriendsHost } from '../ui/social/Friends';

export function App({ updateReady }: { updateReady: () => boolean }) {
  const s = useAppState();
  const tab = useTab();
  const [update, setUpdate] = useState(false);
  useEffect(() => {
    if (s.ready) applyAppearance(s.wallet.theme, s.wallet.logo);
  }, [s.ready, s.wallet.theme, s.wallet.logo]);
  useEffect(() => setSoundEnabled(s.profile.sound !== false), [s.profile.sound]);
  // Einmal-Geschenk mit 2.7.1: 1000 Coins (pro Gerät nur einmal, siehe wallet.gifts)
  useEffect(() => {
    if (!s.ready || !s.profile.onboarded) return;
    const t = setTimeout(() => {
      const got = claimGift('2026-12-05-geschenk-1000', 1000, 'Geschenk');
      if (got) {
        toast(`Geschenk: +${got} Coins`, undefined, 5000);
        play('coin');
      }
    }, 1200);
    return () => clearTimeout(t);
  }, [s.ready, s.profile.onboarded]);
  useEffect(() => {
    if (isNative()) void nativeSelfCheck();
  }, []);
  // Native iOS-App: Home-Symbol passend zum Logo, Daten für die Widgets (leicht verzögert, damit schnelle Eingaben nicht jedes Mal rechnen)
  useEffect(() => {
    if (!s.ready || !isNative()) return;
    setAppIcon(s.wallet.logo).then((r) => {
      if (typeof r === 'object') toast(`Home-Symbol konnte nicht gewechselt werden: ${r.error}`, undefined, 6000);
    });
  }, [s.ready, s.wallet.logo]);
  useEffect(() => {
    if (!s.ready || !isNative()) return;
    const t = setTimeout(() => pushWidgetData(JSON.stringify(buildWidgetSnapshot(getState()))), 1500);
    return () => clearTimeout(t);
  }, [s.ready, s.version]);
  // AltStore-App: Ablaufdatum der Signatur lesen, Erinnerungen 24 h / 3 h vorher planen (bei jedem Start und beim Zurückkehren in die App)
  useEffect(() => {
    if (!s.ready || !isNative()) return;
    const refresh = async () => {
      const ms = await getSignatureExpiry();
      setSignatureExpires(ms);
      scheduleExpiryReminders(ms);
    };
    refresh();
    const onVis = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [s.ready]);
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
        <ExpiryBanner />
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
      <PhotosHost />
      <RecapHost />
      <FriendsHost />
      <ToastHost />
    </div>
  );
}
