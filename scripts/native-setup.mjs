/**
 * Ergänzt die nativen Projekte (nach `npx cap add ios|android` bzw. `cap sync`) um alles, was LiftRank braucht.
 * Idempotent – kann beliebig oft laufen.
 *  iOS:     Apple-Health-Begründungen (Schritte), Kamera-Begründung (Pflicht für den Barcode-Scanner, sonst stürzt die App beim Kamera-Zugriff ab),
 *           Fotomediathek-Begründung (Barcode aus Foto), Face ID (Sperre der Fortschrittsfotos), Mediathek-Export (nur Hinzufügen), nur Hochformat, keine Export-Verschlüsselung.
 *  Android: Kamera- und Benachrichtigungs-Berechtigung.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const IOS_PLIST = 'ios/App/App/Info.plist';
const ANDROID_MANIFEST = 'android/app/src/main/AndroidManifest.xml';

const APP_GROUP = 'group.de.liftrank.app';
/** Logos aus dem Shop außer Klassik (das ist das Standard-Symbol) – muss zu src/rewards/logos.ts passen */
const ALT_ICONS = ['blitz', 'krone', 'lorbeer'];


/** Entfernt `<key>NAME</key>` samt Wert (auch verschachtelte dict/array) aus einer XML-Plist. */
export function removePlistKey(xml, key) {
  const tag = `<key>${key}</key>`;
  const at = xml.indexOf(tag);
  if (at < 0) return xml;
  let i = at + tag.length;
  const rest = xml.slice(i);
  const m = /^\s*<(\/?)([a-zA-Z]+)(\/?)>/.exec(rest);
  if (!m) return xml;
  const name = m[2];
  let end = i + m[0].length;
  if (!m[3] && (name === 'dict' || name === 'array')) {
    let depth = 1;
    const re = new RegExp(`<(/?)${name}(/?)>`, 'g');
    re.lastIndex = end;
    let t;
    while ((t = re.exec(xml))) {
      if (t[2]) continue; // <dict/> selbstschließend
      depth += t[1] ? -1 : 1;
      end = re.lastIndex;
      if (depth === 0) break;
    }
  } else if (!m[3] && name !== 'true' && name !== 'false') {
    end = xml.indexOf(`</${name}>`, end) + name.length + 3;
  }
  // führenden Zeilenumbruch/Tabs vor dem Key mitnehmen
  let start = at;
  while (start > 0 && /[ \t]/.test(xml[start - 1])) start--;
  if (start > 0 && xml[start - 1] === '\n') start--;
  return xml.slice(0, start) + xml.slice(end);
}

const iosKeys = {
  NSCameraUsageDescription: '<string>LiftRank nutzt die Kamera für Barcodes von Lebensmitteln und für deine Fortschrittsfotos. Fotos bleiben nur auf deinem iPhone und werden nie hochgeladen.</string>',
  NSPhotoLibraryUsageDescription: '<string>LiftRank liest den Barcode aus einem Foto, das du auswählst. Das Foto verlässt dein Gerät nicht.</string>',
  NSHealthShareUsageDescription: '<string>LiftRank liest deine Schritte aus Apple Health, um dein Schrittziel und deine Serie anzuzeigen. Die Daten bleiben auf deinem iPhone.</string>',
  NSHealthUpdateUsageDescription: '<string>LiftRank schreibt nichts in Apple Health, ohne dich vorher zu fragen.</string>',
  NSFaceIDUsageDescription: '<string>LiftRank schützt deine Fortschrittsfotos mit Face ID.</string>',
  NSPhotoLibraryAddUsageDescription: '<string>LiftRank speichert nur Fotos oder Zeitraffer, die du selbst exportierst, in deiner Mediathek.</string>',
  ITSAppUsesNonExemptEncryption: '<false/>',
  UISupportedInterfaceOrientations: '<array>\n\t\t<string>UIInterfaceOrientationPortrait</string>\n\t</array>',
};

if (existsSync(IOS_PLIST)) {
  let plist = readFileSync(IOS_PLIST, 'utf8');
  for (const [key, value] of Object.entries(iosKeys)) {
    const re = new RegExp(`\\s*<key>${key}</key>\\s*(<string>[\\s\\S]*?</string>|<array>[\\s\\S]*?</array>|<true/>|<false/>)`);
    plist = plist.replace(re, '');
    plist = plist.replace(/<\/dict>\s*<\/plist>\s*$/, `\t<key>${key}</key>\n\t${value}\n</dict>\n</plist>\n`);
  }
  writeFileSync(IOS_PLIST, plist);
  console.log('✓ iOS Info.plist ergänzt (Health, Kamera, Fotos, Face ID, Mediathek-Export, Hochformat, Verschlüsselung)');
  // Berechtigungen (Entitlements): App Group für die Widgets, optional HealthKit (LR_HEALTHKIT=0 lässt es weg)
  const withHealth = process.env.LR_HEALTHKIT !== '0';
  const ENT_HEAD = '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n<dict>\n';
  const ENT_TAIL = '</dict>\n</plist>\n';
  const entBody = (health) => `\t<key>com.apple.security.application-groups</key>\n\t<array>\n\t\t<string>${APP_GROUP}</string>\n\t</array>\n` + (health ? '\t<key>com.apple.developer.healthkit</key>\n\t<true/>\n\t<key>com.apple.developer.healthkit.access</key>\n\t<array/>\n' : '');
  writeFileSync('ios/App/App/App.entitlements', ENT_HEAD + entBody(withHealth) + ENT_TAIL);
  console.log(`✓ App.entitlements: App Group${withHealth ? ' + HealthKit' : ' (ohne HealthKit)'}`);

  // Eigene Swift-Dateien (Plugin für Widgets + Symbol-Wechsel), Widget-Erweiterung und alternative Symbole kopieren
  const copyDir = (from, to, filter = () => true) => {
    if (!existsSync(from)) return 0;
    mkdirSync(to, { recursive: true });
    let n = 0;
    for (const f of readdirSync(from)) if (filter(f)) { copyFileSync(`${from}/${f}`, `${to}/${f}`); n++; }
    return n;
  };
  copyDir('native/ios/App', 'ios/App/App');
  copyDir('native/ios/icons', 'ios/App/App');
  copyDir('native/ios/Widget', 'ios/App/LiftRankWidget');
  copyFileSync('native/ios/App/LRShared.swift', 'ios/App/LiftRankWidget/LRShared.swift');
  console.log('✓ Swift-Plugin, Widget und alternative Symbole nach ios/ kopiert');

  // capacitor.config.json im App-Paket: eigenes Plugin in die packageClassList aufnehmen.
  // Capacitor registriert beim Start nur Klassen aus dieser Liste (von `cap sync` aus den npm-Plugins erzeugt) und
  // schreibt nur für sie die PluginHeaders in die WebView. Ein später per registerPluginInstance angemeldetes Plugin
  // fehlt dort → registerPlugin() in JS meldet „not implemented on ios“ (im Simulator nachgewiesen, 2026-12-05).
  // Muss nach `npx cap sync ios` laufen (sync schreibt die Datei neu).
  const CAP_CFG = 'ios/App/App/capacitor.config.json';
  if (existsSync(CAP_CFG)) {
    const cfg = JSON.parse(readFileSync(CAP_CFG, 'utf8'));
    const list = Array.isArray(cfg.packageClassList) ? cfg.packageClassList : [];
    if (!list.includes('LiftRankNativePlugin')) list.push('LiftRankNativePlugin');
    cfg.packageClassList = list;
    writeFileSync(CAP_CFG, JSON.stringify(cfg, null, '\t') + '\n');
    console.log(`✓ capacitor.config.json: packageClassList = ${list.join(', ')}`);
  } else console.log('! ios/App/App/capacitor.config.json fehlt – vorher „npx cap sync ios“ ausführen');

  // Storyboard: eigene Hauptansicht, die das Plugin anmeldet
  const SB = 'ios/App/App/Base.lproj/Main.storyboard';
  if (existsSync(SB)) {
    const sb = readFileSync(SB, 'utf8');
    const next = sb.replace(/customClass="CAPBridgeViewController"\s+customModule="Capacitor"/, 'customClass="MainViewController" customModule="App"');
    if (next !== sb) writeFileSync(SB, next);
    console.log(next !== sb || sb.includes('MainViewController') ? '✓ Main.storyboard nutzt MainViewController' : '! Main.storyboard: CAPBridgeViewController nicht gefunden – bitte prüfen');
  }

  // Info.plist: App-Group für AltStore + alternative Symbole (Logos aus dem Shop)
  let plist2 = readFileSync(IOS_PLIST, 'utf8');
  for (const key of ['ALTAppGroups', 'CFBundleIcons']) plist2 = removePlistKey(plist2, key);
  const alt = ALT_ICONS.map((id) => `\t\t\t<key>${id}</key>\n\t\t\t<dict>\n\t\t\t\t<key>CFBundleIconFiles</key>\n\t\t\t\t<array>\n\t\t\t\t\t<string>icon-${id}</string>\n\t\t\t\t</array>\n\t\t\t\t<key>UIPrerenderedIcon</key>\n\t\t\t\t<false/>\n\t\t\t</dict>`).join('\n');
  plist2 = plist2.replace(/<\/dict>\s*<\/plist>\s*$/, `\t<key>ALTAppGroups</key>\n\t<array>\n\t\t<string>${APP_GROUP}</string>\n\t</array>\n\t<key>CFBundleIcons</key>\n\t<dict>\n\t\t<key>CFBundleAlternateIcons</key>\n\t\t<dict>\n${alt}\n\t\t</dict>\n\t</dict>\n</dict>\n</plist>\n`);
  writeFileSync(IOS_PLIST, plist2);
  console.log(`✓ Info.plist: App Group + alternative Symbole (${ALT_ICONS.join(', ')})`);
} else console.log('· Kein iOS-Projekt gefunden (npm run native:add:ios)');

if (existsSync(ANDROID_MANIFEST)) {
  let xml = readFileSync(ANDROID_MANIFEST, 'utf8');
  for (const perm of ['android.permission.CAMERA', 'android.permission.POST_NOTIFICATIONS', 'android.permission.VIBRATE', 'android.permission.health.READ_STEPS']) {
    if (!xml.includes(perm)) xml = xml.replace(/<\/manifest>\s*$/, `    <uses-permission android:name="${perm}" />\n</manifest>\n`);
  }
  if (!xml.includes('android.hardware.camera')) xml = xml.replace(/<\/manifest>\s*$/, '    <uses-feature android:name="android.hardware.camera" android:required="false" />\n</manifest>\n');
  writeFileSync(ANDROID_MANIFEST, xml);
  console.log('✓ AndroidManifest ergänzt (Kamera, Benachrichtigungen)');
} else console.log('· Kein Android-Projekt gefunden (npm run native:add:android)');
