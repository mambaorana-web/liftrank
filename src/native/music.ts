/** Gym-Musik: Links zu YouTube-Music-Playlists aufbereiten (reine Hilfen, kein Netz). */

const YT_HOSTS = new Set(['music.youtube.com', 'youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtu.be']);

/**
 * Macht aus allem, was beim „Teilen“ in YouTube / YouTube Music herauskommt, einen sauberen music.youtube.com-Link.
 *  - erste URL im Text wird genommen (Text drumherum, Satzzeichen am Ende werden ignoriert)
 *  - nur https und nur YouTube-Domains, sonst null
 *  - youtube.com/playlist und /watch → auf music.youtube.com umgeschrieben, youtu.be/<id> → /watch?v=<id>
 *  - Tracking-Parameter (si, feature, pp …) fliegen raus, behalten werden nur list und v
 */
export function normalizeYtMusicUrl(input: string): string | null {
  const m = /https?:\/\/[^\s<>"']+/i.exec(input ?? '');
  if (!m) return null;
  const raw = m[0].replace(/[).,;:!?\]}»“”]+$/, '');
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:') return null;
  const host = u.hostname.toLowerCase();
  if (!YT_HOSTS.has(host)) return null;
  const valid = (x: string | null) => (x && /^[A-Za-z0-9_-]{2,64}$/.test(x) ? x : null);
  let list = valid(u.searchParams.get('list'));
  let v = valid(u.searchParams.get('v'));
  const path = u.pathname.replace(/\/+$/, '') || '/';
  if (host === 'youtu.be' || host === 'www.youtu.be') {
    v = valid(path.slice(1));
    if (!v) return null;
  } else if (path === '/playlist') {
    if (!list) return null;
    v = null;
  } else if (path === '/watch') {
    if (!v && !list) return null;
  } else if (host === 'music.youtube.com' && /^\/browse\/VL([A-Za-z0-9_-]{2,64})$/.test(path)) {
    // Playlist-Seite in YouTube Music: /browse/VL<Playlist-ID>
    list = path.slice('/browse/VL'.length);
    v = null;
  } else {
    return null;
  }
  if (!v && list) return `https://music.youtube.com/playlist?list=${list}`;
  return `https://music.youtube.com/watch?v=${v}${list ? `&list=${list}` : ''}`;
}
