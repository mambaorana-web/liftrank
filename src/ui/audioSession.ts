/**
 * Audio-Sitzung: LiftRank-Töne und die Rückblick-Musik sollen sich über laufende Musik anderer Apps
 * (z. B. YouTube Music Premium im Hintergrund) legen, statt sie anzuhalten.
 *
 * WebKit (Safari/WKWebView ab iOS 17) kennt dafür `navigator.audioSession.type`:
 *  - 'ambient'  → mischt sich mit anderer Wiedergabe, respektiert den Stumm-Schalter
 *  - 'playback' → hält andere Apps an (Standard für Medien-Elemente)
 * Ältere Systeme ohne die Schnittstelle: nichts tun (Web Audio verhält sich dort ohnehin meist wie „ambient“).
 */
interface AudioSessionLike {
  type: string;
}

let applied = false;

export function setAmbientAudio(): boolean {
  if (typeof navigator === 'undefined') return false;
  try {
    const s = (navigator as Navigator & { audioSession?: AudioSessionLike }).audioSession;
    if (!s) return false;
    if (s.type !== 'ambient') s.type = 'ambient';
    applied = true;
    return true;
  } catch {
    return false;
  }
}

/** Für Komponenten: einmal beim ersten Rendern setzen. */
export function useAmbientAudio(): void {
  if (!applied) setAmbientAudio();
}

export function ambientApplied(): boolean {
  return applied;
}
