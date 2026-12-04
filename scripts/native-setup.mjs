/**
 * Ergänzt die nativen Projekte (nach `npx cap add ios|android` bzw. `cap sync`) um alles, was LiftRank braucht.
 * Idempotent – kann beliebig oft laufen.
 *  iOS:     Apple-Health-Begründungen (Schritte), Kamera-Begründung (Pflicht für den Barcode-Scanner, sonst stürzt die App beim Kamera-Zugriff ab),
 *           Fotomediathek-Begründung (Barcode aus Foto), nur Hochformat, keine Export-Verschlüsselung.
 *  Android: Kamera- und Benachrichtigungs-Berechtigung.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const IOS_PLIST = 'ios/App/App/Info.plist';
const ANDROID_MANIFEST = 'android/app/src/main/AndroidManifest.xml';

const iosKeys = {
  NSCameraUsageDescription: '<string>LiftRank nutzt die Kamera nur, um Barcodes von Lebensmitteln zu scannen. Es werden keine Bilder gespeichert oder hochgeladen.</string>',
  NSPhotoLibraryUsageDescription: '<string>LiftRank liest den Barcode aus einem Foto, das du auswählst. Das Foto verlässt dein Gerät nicht.</string>',
  NSHealthShareUsageDescription: '<string>LiftRank liest deine Schritte aus Apple Health, um dein Schrittziel und deine Serie anzuzeigen. Die Daten bleiben auf deinem iPhone.</string>',
  NSHealthUpdateUsageDescription: '<string>LiftRank schreibt nichts in Apple Health, ohne dich vorher zu fragen.</string>',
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
  console.log('✓ iOS Info.plist ergänzt (Health, Kamera, Fotos, Hochformat, Verschlüsselung)');
  // HealthKit-Berechtigung (Entitlement). In Xcode zusätzlich: Signing & Capabilities → + Capability → HealthKit
  const ENT = 'ios/App/App/App.entitlements';
  const ent = existsSync(ENT) ? readFileSync(ENT, 'utf8') : '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n<dict>\n</dict>\n</plist>\n';
  if (!ent.includes('com.apple.developer.healthkit')) {
    writeFileSync(ENT, ent.replace(/<\/dict>\s*<\/plist>\s*$/, '\t<key>com.apple.developer.healthkit</key>\n\t<true/>\n\t<key>com.apple.developer.healthkit.access</key>\n\t<array/>\n</dict>\n</plist>\n'));
    console.log('✓ App.entitlements: HealthKit (in Xcode als Capability bestätigen)');
  }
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
