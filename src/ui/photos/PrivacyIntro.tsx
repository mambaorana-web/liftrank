import { updatePhotoSettings } from '../../app/store';
import { Icon } from '../icons';

/** Einmaliger Datenschutz-Hinweis vor dem ersten Foto bzw. beim ersten Öffnen der Galerie */
export function PrivacyIntro() {
  return (
    <div className="stack privacy-intro" data-testid="photo-intro">
      <div className="pi-icon"><Icon name="user" size={30} /></div>
      <h3 className="serif" style={{ margin: 0, fontSize: 22 }}>Deine Fotos bleiben bei dir</h3>
      <p className="muted" style={{ margin: 0 }}>
        Deine Fotos bleiben nur auf diesem iPhone – kein Upload, keine Cloud, niemand sonst sieht sie. Fotos ohne Shirt sind okay, aber mach nur Bilder, die du auch in einem Jahr noch auf dem Handy haben willst. Keine Nacktfotos.
      </p>
      <p className="small muted" style={{ margin: 0 }}>
        LiftRank bewertet dein Aussehen nie. Coins gibt es fürs Dranbleiben, nicht für Veränderungen am Körper.
      </p>
      <button className="btn primary block" onClick={() => updatePhotoSettings({ introSeen: true })} data-testid="photo-intro-ok">Verstanden</button>
    </div>
  );
}
