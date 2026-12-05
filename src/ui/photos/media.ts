import { useEffect, useState } from 'react';
import { getPhotoBlob } from '../../app/store';

/**
 * Lädt ein Foto (Vorschau oder Vollbild) aus der Datenbank als Objekt-URL und gibt sie beim Unmount wieder frei.
 * In der Galerie werden nur Vorschaubilder geladen – das Vollbild erst im Betrachter.
 */
export function usePhotoUrl(id: string | null | undefined, kind: 'thumb' | 'full'): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!id) {
      setUrl(null);
      return;
    }
    let alive = true;
    let made: string | null = null;
    getPhotoBlob(id, kind)
      .then((b) => {
        if (!alive || !b) return;
        made = URL.createObjectURL(b);
        setUrl(made);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
      setUrl(null);
    };
  }, [id, kind]);
  return url;
}

/** Objekt-URL für einen Blob/eine Datei, die beim Wechsel/Unmount freigegeben wird */
export function useObjectUrl(blob: Blob | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

export function fmtPhotoDate(iso: string, long = false): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12).toLocaleDateString('de-DE', long ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' });
}

export function daysBetween(a: string, b: string): number {
  const pa = a.split('-').map(Number);
  const pb = b.split('-').map(Number);
  return Math.round((new Date(pb[0], pb[1] - 1, pb[2], 12).getTime() - new Date(pa[0], pa[1] - 1, pa[2], 12).getTime()) / 86_400_000);
}
