import { useEffect, useState } from 'react';
import { activateItem, buyItem, useAppState } from '../../app/store';
import { CATALOG, type ItemKind, type ShopItem } from '../../rewards/catalog';
import { logoDataUri } from '../../rewards/logos';
import { MAX_FREEZES, nextMilestone } from '../../rewards/schedule';
import { Icon } from '../icons';
import { haptic, Segmented, Sheet, Switch, toast } from '../components/kit';
import { CoinIcon } from '../components/Coins';
import { RankBadge } from '../components/RankBadge';
import { NextGoal, RankWatch, WeekRings } from '../components/Widgets';
import { isNative } from '../../native/bridge';
import { equipCosmetic } from '../../app/store';
import { useOverview } from '../../app/hooks';
import { defaultSocial } from '../../social/card';
import { cosmeticsOf } from '../../social/cosmetics';
import { myCardView } from '../../social/view';
import type { CosmeticDef, CosmeticKind } from '../../social/types';
import { ProfileCard } from '../social/ProfileCard';
import { CosmeticBuySheet, cosmeticState, useCosmeticCtx } from '../social/ProfileEditor';

const PROFILE_GROUPS: { kind: CosmeticKind; title: string }[] = [
  { kind: 'banner', title: 'Banner' },
  { kind: 'frame', title: 'Avatar-Rahmen' },
  { kind: 'effect', title: 'Profileffekte' },
  { kind: 'nameStyle', title: 'Namensstile' },
];

/** Shop-Reiter „Profil“: jede Kachel zeigt deine Mini-Profilkarte mit dem Gegenstand */
function ProfileShop() {
  const s = useAppState();
  const ov = useOverview();
  const { ctx, overallElo } = useCosmeticCtx();
  const sp = s.profile.social ?? defaultSocial(s.profile);
  const view = myCardView(s, ov);
  const [buy, setBuy] = useState<CosmeticDef | null>(null);
  return (
    <div data-testid="shop-profile">
      {PROFILE_GROUPS.map((g) => (
        <div key={g.kind}>
          <div className="shop-group-title">{g.title}</div>
          <div className="shop-grid">
            {cosmeticsOf(g.kind)
              .filter((d) => d.id !== 'custom')
              .map((d) => {
                const st = cosmeticState(d, ctx, sp.equipped, overallElo);
                return (
                  <div key={d.id} className={'shop-card' + (st.isOn ? ' active' : '')} data-testid={`shop-${g.kind}-${d.id}`}>
                    <div className="shop-pc"><ProfileCard view={view} size="mini" preview={{ [g.kind]: d.id }} /></div>
                    <div>
                      <div className="spread">
                        <b>{d.name}</b>
                        {st.isOn && <span className="chip accent">Aktiv</span>}
                        {!st.isOn && st.unlocked && d.price !== 0 && <span className="chip">{d.unlock ? 'Verdient' : 'Gekauft'}</span>}
                        {!st.unlocked && !st.buyable && <span className="chip">Rang-Belohnung</span>}
                      </div>
                      <div className="muted small" style={{ marginTop: 4 }}>{d.desc}{d.animated ? ' Animiert.' : ''}</div>
                    </div>
                    <div style={{ marginTop: 'auto' }}>
                      {st.unlocked ? (
                        <button className="btn block sm" disabled={st.isOn} onClick={() => { haptic(); if (equipCosmetic(g.kind, d.id)) toast(`${d.name} ausgerüstet`); }} data-testid={`equip-${g.kind}-${d.id}`}>
                          {st.isOn ? 'Ausgerüstet' : 'Ausrüsten'}
                        </button>
                      ) : st.buyable ? (
                        <button className={'btn block sm' + (s.wallet.coins >= (d.price ?? 0) ? ' primary' : '')} onClick={() => setBuy(d)} data-testid={`buy-${g.kind}-${d.id}`}>
                          <CoinIcon size={18} /> {d.price}
                        </button>
                      ) : (
                        <div className="small muted" style={{ minHeight: 40, display: 'flex', alignItems: 'center' }}>🔒 {st.condition}</div>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      ))}
      <CosmeticBuySheet def={buy} onClose={() => setBuy(null)} onBought={(d) => equipCosmetic(d.kind, d.id)} />
    </div>
  );
}

type Tab = 'theme' | 'logo' | 'widget' | 'profil' | 'extra';
const TABS: { value: Tab; label: string }[] = [
  { value: 'theme', label: 'Designs' },
  { value: 'logo', label: 'Logos' },
  { value: 'widget', label: 'Widgets' },
  { value: 'profil', label: 'Profil' },
  { value: 'extra', label: 'Extras' },
];
const PROFILE_NOTE = 'Banner, Rahmen, Effekte und Namensstile für deine Profilkarte – Freunde sehen sie, wenn du deine Karte teilst. Rang-Teile gibt es nicht zu kaufen, die verdienst du dir.';
const NOTE: Record<ItemKind, string> = {
  banner: PROFILE_NOTE,
  frame: PROFILE_NOTE,
  effect: PROFILE_NOTE,
  nameStyle: PROFILE_NOTE,
  theme: 'Ein Design ändert Farben, Hintergrund und Schrift der ganzen App.',
  logo: 'Das Logo erscheint in der App, im Intro und als Browser-Symbol. Fürs iPhone-Home-Symbol: LiftRank vom Home-Bildschirm entfernen und erneut „Zum Home-Bildschirm“ wählen. Unter Windows bleibt das Startmenü-Symbol gleich.',
  widget: 'Web-Apps können keine echten iPhone- oder Windows-Widgets anlegen – deine Widgets erscheinen oben auf der Startseite „Training“.',
  extra: 'Streak-Schutz wird automatisch verbraucht, wenn du einen Tag verpasst.',
};
/** In der iPhone-App gibt es echte Home-Bildschirm-Widgets – gekaufte schalten sich dort frei. */
const NATIVE_LOGO_NOTE =
  'Das aktive Logo wird auch dein Home-Bildschirm-Symbol: Einfach „Aktivieren“ tippen – iOS bestätigt den Wechsel kurz mit einem Hinweis.';
const NATIVE_WIDGET_NOTE =
  'Gekaufte Widgets erscheinen oben auf der Startseite „Training“ und als echtes iPhone-Widget: Home-Bildschirm lange drücken → + → LiftRank → Rang-Uhr, Wochenringe oder Nächstes Ziel. Noch nicht gekaufte zeigen dort ein Schloss.';

function ThemePreview({ id }: { id: string }) {
  return (
    <div className={'shop-preview pv-' + id} data-theme={id} style={{ background: 'linear-gradient(160deg, var(--night), var(--plum))' }}>
      <div style={{ position: 'absolute', inset: 0 }} className="pv-fx" />
      <div style={{ position: 'relative', width: '78%', padding: 12, borderRadius: 14, background: 'linear-gradient(160deg, var(--panel-a), var(--panel-b))', border: '1px solid rgba(var(--acc-rgb),.35)' }}>
        <div className="row" style={{ gap: 10 }}>
          <RankBadge elo={1290} size={34} />
          <div>
            <div style={{ fontFamily: 'var(--serif)', fontSize: 26, lineHeight: 1, color: 'var(--text)' }}>1290</div>
            <div style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 12, color: 'var(--gold-2)' }}>Platin II</div>
          </div>
        </div>
        <div style={{ marginTop: 10, height: 18, borderRadius: 8, background: 'var(--gold-grad)' }} />
      </div>
    </div>
  );
}

function WidgetPreview({ id }: { id: string }) {
  return (
    <div className="shop-preview" style={{ background: 'linear-gradient(160deg, var(--night), var(--plum))', aspectRatio: 'auto', height: 170 }}>
      <div style={{ width: '200%', transform: 'scale(.5)', transformOrigin: 'top center', position: 'absolute', top: 6, pointerEvents: 'none' }} aria-hidden="true">
        {id === 'uhr' ? <RankWatch /> : id === 'ringe' ? <WeekRings /> : <NextGoal />}
      </div>
    </div>
  );
}

function Preview({ it }: { it: ShopItem }) {
  const { wallet } = useAppState();
  if (it.kind === 'theme') return <ThemePreview id={it.id} />;
  if (it.kind === 'widget') return <WidgetPreview id={it.id} />;
  if (it.kind === 'logo')
    return (
      <div className="shop-preview" style={{ background: 'rgba(var(--fg-rgb),.04)' }}>
        <img src={logoDataUri(it.id)} alt="" style={{ width: '46%', borderRadius: 22, boxShadow: '0 16px 40px -16px rgba(0,0,0,.8)' }} />
      </div>
    );
  return (
    <div className="shop-preview" style={{ background: 'rgba(var(--fg-rgb),.04)' }}>
      <div className="center">
        <div style={{ fontSize: 44 }} aria-hidden="true">🛡️</div>
        <div className="small muted">{wallet.freezes}/{MAX_FREEZES} auf Vorrat</div>
      </div>
    </div>
  );
}

export function Shop() {
  const s = useAppState();
  const w = s.wallet;
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('theme');
  const [confirm, setConfirm] = useState<ShopItem | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      const t = (e as CustomEvent).detail as Tab | undefined;
      if (t) setTab(t);
      setOpen(true);
    };
    window.addEventListener('liftrank:shop', on);
    return () => window.removeEventListener('liftrank:shop', on);
  }, []);
  const items = tab === 'profil' ? [] : CATALOG.filter((i) => i.kind === tab);
  const ms = nextMilestone(w.streak);

  const isActive = (it: ShopItem) => (it.kind === 'theme' ? w.theme === it.id : it.kind === 'logo' ? w.logo === it.id : it.kind === 'widget' ? w.widgets.includes(it.id) : false);

  return (
    <>
      <Sheet open={open} onClose={() => setOpen(false)} title="Coin-Shop" wide>
        <div className="card glow" style={{ marginTop: -4 }}>
          <div className="spread">
            <div className="row" style={{ gap: 12 }}>
              <CoinIcon size={44} />
              <div>
                <div className="serif num" style={{ fontSize: 34, lineHeight: 1 }} data-testid="shop-balance">{w.coins}</div>
                <div className="muted small">Coins</div>
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="serif" style={{ fontSize: 22 }}>{w.streak} 🔥</div>
              <div className="muted small">Tage-Streak</div>
            </div>
          </div>
          <div className="muted small mt">Jeden Tag einloggen bringt 10 Coins, jede Woche einen Bonus und alle 50 Tage einen großen Meilenstein. Nächster: {ms.label} in {ms.day - w.streak} Tagen ({ms.amount} Coins).</div>
        </div>
        <div className="mt">
          <Segmented value={tab} onChange={setTab} options={TABS} label="Kategorie" />
        </div>
        <p className="muted small" style={{ margin: '12px 2px' }}>{tab === 'profil' ? PROFILE_NOTE : isNative() && tab === 'widget' ? NATIVE_WIDGET_NOTE : isNative() && tab === 'logo' ? NATIVE_LOGO_NOTE : NOTE[tab]}</p>
        {tab === 'profil' && <ProfileShop />}
        <div className="shop-grid">
          {items.map((it) => {
            const owned = it.kind === 'extra' ? false : w.owned.includes(it.id);
            const active = isActive(it);
            return (
              <div key={it.id} className={'shop-card' + (active ? ' active' : '')} data-testid={`shop-${it.id}`}>
                <Preview it={it} />
                <div>
                  <div className="spread">
                    <b>{it.name}</b>
                    {active && <span className="chip accent">Aktiv</span>}
                    {!active && owned && <span className="chip">Gekauft</span>}
                  </div>
                  <div className="muted small" style={{ marginTop: 4 }}>{it.desc}</div>
                </div>
                <div style={{ marginTop: 'auto' }}>
                  {it.kind === 'widget' && owned ? (
                    <Switch on={active} onChange={() => activateItem(it.id)} label="Auf der Startseite" />
                  ) : owned ? (
                    <button className="btn block sm" disabled={active} onClick={() => { haptic(); activateItem(it.id); }}>
                      {active ? 'Aktiv' : 'Aktivieren'}
                    </button>
                  ) : (
                    <button className={'btn block sm' + (w.coins >= it.price ? ' primary' : '')} onClick={() => setConfirm(it)} data-testid={`buy-${it.id}`} disabled={it.id === 'schutz' && w.freezes >= MAX_FREEZES}>
                      <CoinIcon size={18} /> {it.price}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {tab !== 'extra' && tab !== 'profil' && w.history.length > 0 && (
          <>
            <div className="section-title">Letzte Buchungen</div>
            <div className="card flush list">
              {w.history.slice(0, 6).map((h, i) => (
                <div key={i} className="list-item" style={{ minHeight: 46 }}>
                  <div className="grow"><div className="title small">{h.reason}</div></div>
                  <b className="num" style={{ color: h.amount > 0 ? 'var(--ok)' : 'var(--text-2)' }}>{h.amount > 0 ? '+' : ''}{h.amount}</b>
                </div>
              ))}
            </div>
          </>
        )}
      </Sheet>
      <Sheet open={!!confirm} onClose={() => setConfirm(null)} title={confirm ? `${confirm.name} kaufen?` : ''}>
        {confirm && (
          <div className="stack">
            <Preview it={confirm} />
            {w.coins >= confirm.price ? (
              <p className="muted" style={{ margin: 0 }}>
                Für <b style={{ color: 'var(--text)' }}>{confirm.price} Coins</b>. Danach hast du noch {w.coins - confirm.price} Coins.
                {confirm.kind !== 'extra' ? ' Gekauftes bleibt dir für immer.' : ''}
              </p>
            ) : (
              <p className="muted" style={{ margin: 0 }}>Dir fehlen noch <b style={{ color: 'var(--text)' }}>{confirm.price - w.coins} Coins</b>. Mit deiner Streak sammelst du jeden Tag mindestens 10.</p>
            )}
            <button
              className="btn primary block"
              disabled={w.coins < confirm.price}
              data-testid="confirm-buy"
              onClick={() => {
                const r = buyItem(confirm.id);
                if (!r.ok) return toast(r.reason);
                haptic('success', 'unlock');
                toast(confirm.kind === 'extra' ? 'Streak-Schutz gekauft' : `${confirm.name} freigeschaltet`);
                setConfirm(null);
              }}
            >
              <Icon name="check" /> Für {confirm.price} Coins kaufen
            </button>
          </div>
        )}
      </Sheet>
    </>
  );
}
