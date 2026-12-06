/**
 * Test-Einstieg für e2e/social.mjs: die normale App plus <FriendsHost />, solange die Freunde noch nicht in App.tsx
 * eingebaut sind. Doppelt eingebaut ist harmlos – FriendsHost zeichnet nur einmal.
 */
import '../src/main.tsx';
import { createRoot } from 'react-dom/client';
import { FriendsHost } from '../src/ui/social/Friends';

const el = document.createElement('div');
el.id = 'social-harness';
document.body.appendChild(el);
createRoot(el).render(<FriendsHost />);
