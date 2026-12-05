/**
 * Test-Einstieg für e2e/recap.mjs: die normale App plus <RecapHost />, solange der Rückblick noch nicht in App.tsx
 * eingebaut ist. Nach dem Einbau in App.tsx diesen <RecapHost /> entfernen, sonst öffnet sich der Rückblick doppelt.
 */
import '../src/main.tsx';
import { createRoot } from 'react-dom/client';
import { RecapEntryCard } from '../src/ui/screens/Recap';
import { GymMusicButton } from '../src/ui/components/GymMusic';

const el = document.createElement('div');
el.id = 'recap-harness';
document.body.appendChild(el);
createRoot(el).render(
  <>
    <div id="harness-tools" style={{ position: 'fixed', left: 8, right: 8, bottom: 96, zIndex: 50, display: 'none' }}>
      <RecapEntryCard />
      <GymMusicButton />
    </div>
  </>,
);
