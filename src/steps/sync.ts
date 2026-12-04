/** Schritte aus Apple Health / Health Connect übernehmen (nur App-Store-Version). */
import { getState, recordSteps, setHealthLinked } from '../app/store';
import { healthAvailable, readDailySteps, requestStepAccess } from '../native/bridge';

let running: Promise<boolean> | null = null;

export async function linkHealth(): Promise<boolean> {
  if (!(await healthAvailable())) return false;
  const ok = await requestStepAccess();
  setHealthLinked(ok, getState().steps.lastSync);
  if (ok) await syncHealthSteps(true);
  return ok;
}

/** Synchronisiert höchstens alle 60 s (oder sofort mit force). */
export function syncHealthSteps(force = false): Promise<boolean> {
  const st = getState().steps;
  if (!st.healthLinked) return Promise.resolve(false);
  if (!force && st.lastSync && Date.now() - st.lastSync < 60_000) return Promise.resolve(true);
  if (running) return running;
  running = (async () => {
    try {
      const days = await readDailySteps(14);
      if (!days) return false;
      for (const [date, steps] of Object.entries(days)) recordSteps(date, steps, 'health');
      setHealthLinked(true, Date.now());
      return true;
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Beim Start und jedes Mal, wenn die App wieder sichtbar wird. */
export function startHealthAutoSync() {
  syncHealthSteps();
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && syncHealthSteps());
  setInterval(() => document.visibilityState === 'visible' && syncHealthSteps(), 5 * 60_000);
}
