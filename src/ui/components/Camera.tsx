import { useEffect, useRef, useState } from 'react';
import { Icon } from '../icons';
import { play } from '../sound';
import { usePhotoUrl } from '../photos/media';
import '../photos.css';

export function cameraAvailable(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

/**
 * Live-Kamera für Fortschrittsfotos:
 *  - Geister-Bild: das letzte Foto derselben Pose liegt halb durchsichtig darüber (gleicher Abstand, gleiche Haltung)
 *  - Selbstauslöser 3/10 s mit Countdown und Ton, Gitterlinien, Front-/Rückkamera
 *  - Ausschnitt 3:4 wie das fertige Foto
 * Alle Kamera-Spuren werden beim Schließen gestoppt (sonst bleibt die Kamera-Anzeige im iOS-Statusbalken an).
 */
export function Camera({ ghostId, onShot, onFallback, onCancel }: { ghostId: string | null; onShot: (frame: HTMLCanvasElement) => void; onFallback: () => void; onCancel: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [ghost, setGhost] = useState(0.35);
  const [grid, setGrid] = useState(true);
  const [timer, setTimer] = useState<0 | 3 | 10>(3);
  const [count, setCount] = useState<number | null>(null);
  const ghostUrl = usePhotoUrl(ghostId, 'full');

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    const stop = () => {
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
    };
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1920 } }, audio: false });
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stop();
        stream.current = s;
        const v = video.current;
        if (v) {
          v.srcObject = s;
          await v.play().catch(() => undefined);
        }
        setError(null);
      } catch (e) {
        if (!cancelled) setError((e as Error).name === 'NotAllowedError' ? 'Kein Zugriff auf die Kamera. Erlaube ihn in den Einstellungen – oder wähle ein Foto.' : 'Die Kamera ist gerade nicht verfügbar.');
      }
    })();
    return () => {
      cancelled = true;
      stop();
    };
  }, [facing]);

  // Countdown
  useEffect(() => {
    if (count == null) return;
    if (count === 0) {
      shoot();
      setCount(null);
      return;
    }
    play('tick');
    const t = setTimeout(() => setCount(count - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  const shoot = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext('2d')!;
    // Frontkamera: Vorschau ist gespiegelt (wie ein Spiegel) – das Foto auch, damit es zur Vorschau und zum Geister-Bild passt
    if (facing === 'user') {
      ctx.translate(c.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, 0, 0, c.width, c.height);
    play('check');
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    onShot(c);
  };

  const trigger = () => (timer ? setCount(timer) : shoot());
  const mirrored = facing === 'user';

  return (
    <div className="cam" data-testid="camera">
      <div className="cam-frame">
        {error ? (
          <div className="cam-error">
            <Icon name="alert" size={28} />
            <p>{error}</p>
            <button className="btn primary" onClick={onFallback}>Foto auswählen</button>
          </div>
        ) : (
          <>
            <video ref={video} playsInline muted autoPlay onLoadedMetadata={() => setReady(true)} style={{ transform: mirrored ? 'scaleX(-1)' : undefined }} />
            {ghostUrl && ghost > 0 && <img className="cam-ghost" src={ghostUrl} alt="" style={{ opacity: ghost }} />}
            {grid && <div className="cam-grid" aria-hidden="true" />}
            {count != null && count > 0 && <div className="cam-count" aria-live="assertive">{count}</div>}
            {!ready && <div className="cam-wait">Kamera startet …</div>}
          </>
        )}
      </div>

      {!error && (
        <>
          {ghostUrl && (
            <label className="cam-slider">
              <span>Geister-Bild</span>
              <input type="range" min={0} max={0.7} step={0.05} value={ghost} onChange={(e) => setGhost(Number(e.target.value))} aria-label="Deckkraft des letzten Fotos" />
            </label>
          )}
          <div className="cam-tools">
            <button className={'chip' + (grid ? ' accent' : '')} onClick={() => setGrid(!grid)} aria-pressed={grid}>Gitter</button>
            {([0, 3, 10] as const).map((t) => (
              <button key={t} className={'chip' + (timer === t ? ' accent' : '')} onClick={() => setTimer(t)} aria-pressed={timer === t}>
                {t ? `${t} s` : 'Sofort'}
              </button>
            ))}
          </div>
          <div className="cam-actions">
            <button className="icon-btn big" onClick={onCancel} aria-label="Abbrechen"><Icon name="x" /></button>
            <button className="cam-shutter" onClick={count == null ? trigger : () => setCount(null)} disabled={!ready} aria-label={count == null ? 'Foto aufnehmen' : 'Selbstauslöser abbrechen'} data-testid="shutter">
              <i />
            </button>
            <button className="icon-btn big cam-flip" onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')} aria-label={facing === 'user' ? 'Zur Rückkamera wechseln' : 'Zur Frontkamera wechseln'}>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 7h-3l-2-3H9L7 7H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1Z" /><path d="M9 13a3 3 0 0 1 5.2-2M15 13a3 3 0 0 1-5.2 2" /><path d="M14 9.5V11h-1.5M10 16.5V15h1.5" /></svg>
            </button>
          </div>
          <button className="btn ghost block" onClick={onFallback}>Aus der Mediathek wählen</button>
        </>
      )}
    </div>
  );
}
