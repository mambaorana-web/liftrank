import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultProfile, SEED_EQUIPMENT, SEED_EXERCISES } from '../src/data/seed.ts';
import type { Equipment, Workout } from '../src/data/types.ts';
import { buildMyCard, CardError, decodeCard, defaultSocial, encodeCard, findCode, FRIEND_ID_RE, MAX_CODE_NO_IMAGES, newFriendId, validateCard, type CardSource } from '../src/social/card.ts';
import { commonExercises, compareProfiles, exerciseKey, historyFor, leaderboard, normalizeName, progress4w } from '../src/social/compare.ts';
import { COSMETICS, cosmetic, cosmeticKey, cosmeticsOf, DEFAULT_EQUIPPED, isUnlocked, sanitizeEquipped, unlockProgress } from '../src/social/cosmetics.ts';
import { BADGES, computeBadges, totalTonnes } from '../src/social/badges.ts';
import { friendCardView, myCardView } from '../src/social/view.ts';
import { CATALOG } from '../src/rewards/catalog.ts';
import { computeOverview } from '../src/ranking/engine.ts';
import type { FriendCard } from '../src/social/types.ts';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 6, 12);

/** Realistische Daten: 26 Wochen, 2 Trainings pro Woche, alle 11 „Mein Gym“-Übungen, langsam steigend */
function source(opts: { weeks?: number; strength?: number; social?: Partial<ReturnType<typeof defaultSocial>> } = {}): CardSource {
  const weeks = opts.weeks ?? 26;
  const k = opts.strength ?? 1;
  const exercises = SEED_EXERCISES.filter((e) => e.section === 'mein-gym');
  const equipment: Record<string, Equipment> = Object.fromEntries(SEED_EQUIPMENT.map((e) => [e.id, e]));
  const workouts: Workout[] = [];
  let n = 0;
  for (let wk = weeks - 1; wk >= 0; wk--) {
    for (const off of [1, 4]) {
      const start = NOW - wk * 7 * DAY - off * DAY;
      const prog = 1 + (weeks - wk) * 0.01;
      workouts.push({
        id: `w${n++}`,
        name: 'Oberkörper',
        startedAt: start,
        endedAt: start + 3600_000,
        createdAt: start,
        updatedAt: start,
        exercises: exercises.map((e, i) => ({
          id: `we${n}-${i}`,
          exerciseId: e.id,
          sets: [
            { id: `s${n}-${i}-0`, type: 'warmup', weight: 10, reps: 12, done: true },
            { id: `s${n}-${i}-1`, type: 'work', weight: Math.round((20 + i * 6) * k * prog), reps: 8, done: true },
            { id: `s${n}-${i}-2`, type: 'work', weight: Math.round((20 + i * 6) * k * prog), reps: 7, done: true },
          ],
        })),
      });
    }
  }
  const profile = { ...defaultProfile(), birthDate: '2009-05-01', bodyweightKg: 72, createdAt: NOW - 200 * DAY };
  profile.social = { ...defaultSocial(profile, NOW), displayName: 'Noah', ...opts.social };
  return { profile, exercises, equipment, workouts, bodyweights: [], wallet: { streak: 12, bestStreak: 31 } };
}

test('Freundes-ID: Format LR-XXXX-XXXX (Crockford) und zufällig', () => {
  const ids = new Set(Array.from({ length: 50 }, () => newFriendId()));
  assert.equal(ids.size, 50);
  for (const id of ids) assert.match(id, FRIEND_ID_RE);
  assert.ok(![...ids].some((id) => /[ILOU]/.test(id.slice(3))));
});

test('Karte: bauen → kodieren → dekodieren ergibt dieselben Daten (LRF1, deflate)', async () => {
  const card = buildMyCard(source(), { now: NOW });
  assert.equal(card.v, 1);
  assert.equal(card.displayName, 'Noah');
  assert.equal(card.exercises.length, 11);
  assert.ok(card.history.length > 20 && card.history.length <= 26);
  assert.ok(card.overall.age != null && card.overall.all != null);
  assert.ok(card.overall.age! >= card.overall.all!, 'Altersgruppe ist der leichtere Vergleich');
  const code = await encodeCard(card);
  assert.ok(code.startsWith('LRF1:'));
  const back = await decodeCard(`Füg mich in LiftRank hinzu: ${code} 💪`);
  assert.deepEqual(back.overall, card.overall);
  assert.deepEqual(back.muscles, card.muscles);
  assert.equal(back.exercises.length, card.exercises.length);
  assert.deepEqual(back.exercises[0].elo, card.exercises[0].elo);
  assert.equal(back.friendId, card.friendId);
  assert.equal(findCode(`hallo ${code} tschüss`), code);
});

test('Karte: ohne Bilder höchstens 6 KB – auch mit 11 Übungen und 26 Wochen (Verläufe werden bei Bedarf ausgedünnt)', async () => {
  const card = buildMyCard(source(), { now: NOW });
  const code = await encodeCard(card);
  assert.ok(code.length <= MAX_CODE_NO_IMAGES, `Code ${code.length} Zeichen`);
  const back = await decodeCard(code);
  assert.ok(back.history.length >= 2, 'Gesamt-Verlauf bleibt erhalten');
});

test('Datenschutz: Standard-Karte ohne Profilbild, eigenes Banner, Körpergewicht, Alter – nie Fotos oder Ernährung', () => {
  const src = source({ social: { equipped: { ...DEFAULT_EQUIPPED, banner: 'custom' }, customBanner: 'data:image/jpeg;base64,AAAA' } });
  src.profile.avatar = 'data:image/jpeg;base64,BBBB';
  const card = buildMyCard(src, { now: NOW, avatar: 'data:image/jpeg;base64,CCCC', customBanner: 'data:image/jpeg;base64,DDDD' });
  assert.equal(card.avatar, undefined);
  assert.equal(card.customBanner, undefined);
  assert.equal(card.equipped.banner, 'monaco', 'ohne geteiltes Bild fällt das eigene Banner auf den Standard');
  assert.equal(card.stats.bodyweightKg, undefined);
  assert.equal(card.stats.age, undefined);
  const json = JSON.stringify(card);
  for (const bad of ['birthDate', '2009-05-01', 'photo', 'nutri', 'foodlog', 'steps', 'note', 'equipment']) assert.ok(!json.includes(bad), `enthält „${bad}“`);
  // mit Schaltern
  const src2 = source({ social: { share: { avatar: true, banner: true, bodyweight: true, age: true }, equipped: { ...DEFAULT_EQUIPPED, banner: 'custom' } } });
  const card2 = buildMyCard(src2, { now: NOW, avatar: 'data:image/jpeg;base64,CCCC', customBanner: 'data:image/jpeg;base64,DDDD' });
  assert.equal(card2.avatar, 'data:image/jpeg;base64,CCCC');
  assert.equal(card2.customBanner, 'data:image/jpeg;base64,DDDD');
  assert.equal(card2.equipped.banner, 'custom');
  assert.equal(card2.stats.bodyweightKg, 72);
  assert.equal(card2.stats.age, 17);
});

async function rejects(text: string, msg?: RegExp) {
  await assert.rejects(decodeCard(text), (e: unknown) => e instanceof CardError && (!msg || msg.test((e as Error).message)));
}

async function codeOf(mutate: (c: Record<string, unknown>) => void): Promise<string> {
  const card = JSON.parse(JSON.stringify(buildMyCard(source({ weeks: 4 }), { now: NOW }))) as Record<string, unknown>;
  mutate(card);
  const json = new TextEncoder().encode(JSON.stringify(card));
  let bin = '';
  for (const b of json) bin += String.fromCharCode(b);
  return 'LRF0:' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

test('Ungültige Codes werden abgelehnt', async () => {
  const good = await encodeCard(buildMyCard(source({ weeks: 4 }), { now: NOW }));
  await rejects(good.slice(0, Math.floor(good.length / 2)), /unvollständig oder beschädigt/);
  await rejects('kein Code hier');
  await rejects('LRF1:!!!!');
  await rejects('LRF0:' + 'A'.repeat(130 * 1024));
  await rejects(await codeOf((c) => (c.v = 2)), /neueren LiftRank-Version/);
  await rejects(await codeOf((c) => (c.v = 0)));
  await rejects(await codeOf((c) => ((c.overall as Record<string, unknown>).all = 5000)));
  await rejects(await codeOf((c) => (c.displayName = 'x'.repeat(30))));
  await rejects(await codeOf((c) => (c.cardColors = ['red', '#000000'])));
  await rejects(await codeOf((c) => (c.avatar = 'data:image/svg+xml;base64,PHN2Zz4=')));
  await rejects(await codeOf((c) => (c.avatar = 'javascript:alert(1)')));
  await rejects(await codeOf((c) => (c.avatar = 'data:image/jpeg;base64,' + 'A'.repeat(90 * 1024))));
  await rejects(await codeOf((c) => (c.friendId = 'LR-1234')));
  await rejects(await codeOf((c) => (c.exercises = Array.from({ length: 70 }, () => (c.exercises as unknown[])[0]))));
  await rejects(await codeOf((c) => (c.stats = null)));
});

test('Texte bleiben reine Texte; unbekannte Felder und Cosmetics werden verworfen bzw. ersetzt', async () => {
  const code = await codeOf((c) => {
    c.displayName = '<script>x</script>';
    c.status = '<img src=x onerror=alert(1)>';
    c.__proto__x = 'böse';
    c.extra = { a: 1 };
    c.equipped = { banner: 'gibtsnicht', frame: 'goldring', effect: 'kein', nameStyle: 'gold' };
    (c.muscles as Record<string, unknown>).fluegel = { age: 1, all: 2 };
  });
  const card = await decodeCard(code);
  assert.equal(card.displayName, '<script>x</script>');
  assert.equal(typeof card.status, 'string');
  assert.equal((card as unknown as Record<string, unknown>).extra, undefined);
  assert.equal((card as unknown as Record<string, unknown>).__proto__x, undefined);
  assert.equal(card.equipped.banner, 'monaco');
  assert.equal(card.equipped.frame, 'goldring');
  assert.equal(card.muscles.fluegel, undefined);
});

function friendCard(strength: number, name: string, edit?: (c: FriendCard) => void): FriendCard {
  const c = buildMyCard(source({ strength, social: { displayName: name } }), { now: NOW });
  c.friendId = newFriendId();
  edit?.(c);
  return validateCard(JSON.parse(JSON.stringify(c)));
}

test('Vergleich: gemeinsame Übungen über standardsKey und Namen, Führung, Differenz, Modus', () => {
  const me = friendCard(1.15, 'Noah');
  const friend = friendCard(1, 'Ben', (c) => {
    // Freund hat eine Übung umbenannt (gleicher Schlüssel) und eine ohne Schlüssel, aber gleichem Namen
    c.exercises[0].name = 'Multipresse schräg';
    delete c.exercises[1].standardsKey;
    c.exercises = c.exercises.slice(0, 9);
  });
  delete me.exercises[1].standardsKey;
  const cmp = compareProfiles(me, friend, 'all');
  assert.equal(cmp.exercises.length, 9);
  assert.ok(cmp.exercises.some((e) => e.friend.name === 'Multipresse schräg'));
  assert.equal(cmp.leadCount.total, 9);
  assert.equal(cmp.leadCount.me + cmp.leadCount.friend + cmp.leadCount.tie, 9);
  assert.ok(cmp.leadCount.me >= 7, `Noah ist stärker: ${JSON.stringify(cmp.leadCount)}`);
  assert.equal(cmp.overall.diff, cmp.overall.me! - cmp.overall.friend!);
  assert.ok(cmp.overall.diff! > 0);
  assert.equal(cmp.muscles.length, 8);
  assert.equal(cmp.muscles.find((m) => m.id === 'beine')?.me, null, 'Beine ohne Daten');
  const age = compareProfiles(me, friend, 'age');
  assert.ok(age.overall.me! >= cmp.overall.me!, 'Modus Altersgruppe nutzt die age-Werte');
  assert.ok(cmp.history.me.length > 10 && cmp.history.friend.length > 10);
  assert.ok(cmp.progress4w.me != null && cmp.progress4w.me > 0, 'Fortschritt über 4 Wochen positiv');
  const hx = historyFor(me, friend, 'all', { kind: 'exercise', key: cmp.exercises[0].key });
  assert.ok(hx.me.length > 0 && hx.friend.length > 0);
  const hg = historyFor(me, friend, 'all', { kind: 'group', id: 'brust' });
  assert.ok(hg.me.length > 0);
  assert.deepEqual(commonExercises(me, { ...friend, exercises: [] }, 'all'), []);
});

test('Vergleich: Hilfsfunktionen', () => {
  assert.equal(normalizeName('Bizeps-Curls am Kabel (gerade Stange)'), 'bizeps curls am kabel');
  assert.equal(normalizeName('Überkopf Trizeps'), 'ueberkopf trizeps');
  assert.equal(exerciseKey({ name: 'X', standardsKey: 'lat_pulldown' }), 'k:lat_pulldown');
  assert.equal(progress4w([{ t: NOW - 35 * DAY, elo: 900 }, { t: NOW - 28 * DAY, elo: 950 }, { t: NOW, elo: 1000 }], NOW), 50);
  assert.equal(progress4w([{ t: NOW, elo: 1000 }], NOW), null);
});

test('Bestenliste unter Freunden', () => {
  const me = friendCard(1.1, 'Noah');
  const a = friendCard(1.3, 'Ali');
  const b = friendCard(0.8, 'Ben');
  const rows = leaderboard(me, [a, b], 'all');
  assert.deepEqual(rows.map((r) => r.name), ['Ali', 'Noah', 'Ben']);
  assert.equal(rows.find((r) => r.isMe)?.rank, 2);
  const key = exerciseKey(me.exercises[4]);
  const ex = leaderboard(me, [a, b], 'all', { kind: 'exercise', key });
  assert.equal(ex.length, 3);
  assert.equal(ex[0].name, 'Ali');
});

test('Cosmetics: Katalog, Freischaltung, Fortschrittstext', () => {
  for (const kind of ['banner', 'frame', 'effect', 'nameStyle'] as const) {
    assert.ok(cosmeticsOf(kind).length >= 5, kind);
    assert.ok(cosmetic(DEFAULT_EQUIPPED[kind], kind)?.price === 0, `Standard ${kind} gratis`);
  }
  // eindeutige Shop-Schlüssel, Preise in den Spannen aus dem Auftrag
  const keys = COSMETICS.map(cosmeticKey);
  assert.equal(new Set(keys).size, keys.length);
  for (const c of COSMETICS.filter((x) => x.price)) {
    const p = c.price!;
    const range = c.kind === 'banner' ? (c.animated ? [300, 500] : [100, 200]) : c.kind === 'frame' ? [150, 400] : c.kind === 'effect' ? [250, 600] : [100, 300];
    assert.ok(p >= range[0] && p <= range[1], `${c.id}: ${p}`);
  }
  assert.ok(COSMETICS.filter((c) => c.price && c.price > 0).every((c) => CATALOG.some((i) => i.id === cosmeticKey(c) && i.price === c.price && i.kind === c.kind)), 'kaufbare im Shop');
  assert.ok(!CATALOG.some((i) => i.id === 'frame:diamantfacette'), 'Rang-Rahmen nicht kaufbar');
  const ctx = { owned: ['banner:carbon'], bestOverallTierIndex: 4, streak: 12, workouts: 20 };
  assert.ok(isUnlocked(cosmetic('carbon', 'banner')!, ctx));
  assert.ok(!isUnlocked(cosmetic('nordlicht', 'banner')!, ctx));
  assert.ok(isUnlocked(cosmetic('platinkranz')!, ctx));
  assert.ok(!isUnlocked(cosmetic('diamantfacette')!, ctx));
  assert.ok(!isUnlocked(cosmetic('serienglut')!, ctx));
  assert.equal(unlockProgress(cosmetic('diamantfacette')!, ctx, 1300), 'Diamant-Rang erreichen – du bist Platin II');
  assert.equal(unlockProgress(cosmetic('serienglut')!, ctx), 'Serie von 30 Tagen erreichen – deine beste: 12');
  assert.equal(unlockProgress(cosmetic('carbon', 'banner')!, ctx), null);
  assert.deepEqual(sanitizeEquipped({ banner: 'nordlicht', frame: 'quatsch' }, ctx), DEFAULT_EQUIPPED);
  assert.equal(cosmetic('frame:kein')?.kind, 'frame');
});

test('Abzeichen: aus den Daten berechnet, mit Datum des ersten Erreichens', () => {
  const src = source({ weeks: 26 });
  src.workouts[0].startedAt = new Date(2026, 5, 1, 6, 30).getTime();
  src.workouts[0].endedAt = src.workouts[0].startedAt + 3600_000;
  src.workouts[3].startedAt = new Date(2026, 6, 1, 22, 15).getTime();
  src.workouts[3].endedAt = src.workouts[3].startedAt + 3600_000;
  const b = computeBadges({ workouts: src.workouts, bestStreak: 31, bestOverall: { tierIndex: 4, date: NOW - DAY }, now: NOW });
  const ids = b.map((x) => x.id);
  for (const id of ['tier:platin', 'serie7', 'serie30', 'training10', 'training50', 'erster-pr', 'tonnen1', 'tonnen10', 'fruehaufsteher', 'nachteule']) assert.ok(ids.includes(id), id);
  assert.ok(!ids.includes('serie100') && !ids.includes('training100'));
  assert.ok(!ids.some((x) => x.startsWith('tier:') && x !== 'tier:platin'), 'nur der höchste Rang');
  const sorted = src.workouts.filter((w) => w.endedAt).sort((x, y) => x.startedAt - y.startedAt);
  assert.equal(b.find((x) => x.id === 'training10')?.date, sorted[9].endedAt);
  assert.ok(b.every((x) => BADGES.some((d) => d.id === x.id)));
  // bekanntes Datum bleibt
  const kept = computeBadges({ workouts: src.workouts, bestStreak: 31, bestOverall: null, knownDates: { serie7: 123 }, now: NOW });
  assert.equal(kept.find((x) => x.id === 'serie7')?.date, 123);
  // Aufwärmsätze zählen nicht zu den Tonnen
  assert.ok(totalTonnes(src.workouts) > 10);
  const warm = src.workouts.map((w) => ({ ...w, exercises: w.exercises.map((we) => ({ ...we, sets: we.sets.filter((x) => x.type === 'warmup') })) }));
  assert.equal(totalTonnes(warm), 0);
});

test('Ansichten: eigene Karte und Freundeskarte', () => {
  const src = source({ social: { showcase: ['ex-latzug', 'gibtsnicht'], status: 'Push-Day', badges: ['serie30'] } });
  const ov = computeOverview({ ...src, mode: 'all', asOf: NOW });
  const mine = myCardView(src, ov, NOW);
  assert.equal(mine.isMe, true);
  assert.equal(mine.status, 'Push-Day');
  assert.ok(mine.overallElo != null);
  assert.deepEqual(mine.badges.map((x) => x.id), ['serie30']);
  assert.ok(mine.showcase.length <= 1);
  const card = buildMyCard(src, { now: NOW });
  const fv = friendCardView(card, 'age');
  assert.equal(fv.isMe, false);
  assert.equal(fv.overallElo, card.overall.age);
  assert.equal(fv.updatedAt, NOW);
});
