import { nativeShareFile } from '../native/bridge';

/**
 * Datei speichern/teilen – überall gleich aufrufbar:
 *  1. iOS-App: natives Teilen-Menü (Bild sichern, In „Dateien“ sichern, Nachrichten …). In der App gibt es keine Downloads.
 *  2. Handy-Browser: Web Share API mit Datei
 *  3. sonst: normaler Download
 * Rückgabe: true = geteilt/gespeichert, false = abgebrochen.
 */
export async function saveFile(name: string, content: string | Uint8Array | Blob, mime: string): Promise<boolean> {
  const blob = content instanceof Blob ? content : new Blob([content as BlobPart], { type: mime });
  const native = await nativeShareFile(name, new Uint8Array(await blob.arrayBuffer()));
  if (native === true) return true;
  if (native === 'cancelled') return false;
  const file = new File([blob], name, { type: mime });
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (coarse && nav.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
  return true;
}
