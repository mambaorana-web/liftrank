import test from 'node:test';
import assert from 'node:assert/strict';
import { addFriendFromCode, buyCosmetic, CardError, claimGift, cosmeticCtx, equipCosmetic, getState, myFriendCard, myFriendCode, removeFriend, setFriendNickname, syncBadgeDates, updateSocial } from '../src/app/store.ts';
import { encodeCard, newFriendId } from '../src/social/card.ts';
import type { FriendCard } from '../src/social/types.ts';

test('Profilkarte: wird angelegt, Texte werden gekürzt', () => {
  updateSocial({ displayName: 'Noah der sehr sehr lange Name', status: 'Push-Day 💪' });
  const s = getState().profile.social!;
  assert.match(s.friendId, /^LR-/);
  assert.equal(s.displayName.length, 24);
  assert.equal(s.status, 'Push-Day 💪');
  assert.equal(getState().profile.social!.friendId, s.friendId, 'gleiche ID bei jedem Zugriff');
  updateSocial({ cardColors: ['rot', '#000000'] as [string, string] });
  assert.deepEqual(getState().profile.social!.cardColors, s.cardColors, 'ungültige Farben werden ignoriert');
});

test('Cosmetics: kaufen über die Wallet und ausrüsten – nur Freigeschaltetes', () => {
  assert.equal(equipCosmetic('banner', 'nordlicht'), false, 'nicht gekauft');
  assert.equal(buyCosmetic('nordlicht'), false, 'zu wenig Coins');
  claimGift('test-social', 2000, 'Test');
  const before = getState().wallet.coins;
  assert.equal(buyCosmetic('nordlicht'), true);
  assert.equal(getState().wallet.coins, before - 350);
  assert.ok(getState().wallet.owned.includes('banner:nordlicht'));
  assert.equal(buyCosmetic('nordlicht'), false, 'schon gekauft');
  assert.equal(equipCosmetic('banner', 'nordlicht'), true);
  assert.equal(getState().profile.social!.equipped.banner, 'nordlicht');
  assert.equal(buyCosmetic('diamantfacette'), false, 'Rang-Rahmen nicht kaufbar');
  assert.equal(equipCosmetic('frame', 'diamantfacette'), false);
  assert.equal(equipCosmetic('frame', 'kein'), true);
  assert.equal(buyCosmetic('frame:goldring'), true, 'Shop-Schlüssel funktioniert auch');
  assert.equal(equipCosmetic('frame', 'goldring'), true);
  assert.equal(cosmeticCtx().owned.includes('frame:goldring'), true);
});

test('Freunde: eigener Code, hinzufügen, aktualisieren, Spitzname, entfernen', async () => {
  syncBadgeDates();
  const mine = await myFriendCode();
  assert.match(mine, /^LRF[01]:/);
  assert.deepEqual(await addFriendFromCode(mine), { status: 'own' });
  const card: FriendCard = { ...myFriendCard(), friendId: newFriendId(), displayName: 'Ben' };
  const r1 = await addFriendFromCode('Hey: ' + (await encodeCard(card)));
  assert.equal(r1.status, 'added');
  assert.equal(getState().friends.length, 1);
  const r2 = await addFriendFromCode(await encodeCard({ ...card, status: 'Neu!', updatedAt: card.updatedAt + 1000 }));
  assert.equal(r2.status, 'updated');
  assert.equal(getState().friends.length, 1);
  assert.equal(getState().friends[0].card.status, 'Neu!');
  setFriendNickname(card.friendId, '  Benni  ');
  assert.equal(getState().friends[0].nickname, 'Benni');
  await assert.rejects(addFriendFromCode('LRF1:kaputt'), CardError);
  removeFriend(card.friendId);
  assert.equal(getState().friends.length, 0);
});

test('Backup: Profilkarte und Freunde enthalten, eigenes Banner-Bild nur mit „Fotos ins Backup“', async () => {
  const { buildBackup, BACKUP_SCHEMA, updatePhotoSettings } = await import('../src/app/store.ts');
  updateSocial({ customBanner: 'data:image/jpeg;base64,AAAA' });
  const card: FriendCard = { ...myFriendCard(), friendId: newFriendId(), displayName: 'Ali' };
  await addFriendFromCode(await encodeCard(card));
  updatePhotoSettings({ includeInBackup: false });
  let b = buildBackup();
  assert.equal(b.schema, BACKUP_SCHEMA);
  assert.ok(b.schema >= 3);
  assert.equal(b.data.friends?.length, 1);
  assert.ok(b.data.profile.social?.friendId);
  assert.equal(b.data.profile.social?.customBanner, undefined);
  updatePhotoSettings({ includeInBackup: true });
  b = buildBackup();
  assert.equal(b.data.profile.social?.customBanner, 'data:image/jpeg;base64,AAAA');
});
