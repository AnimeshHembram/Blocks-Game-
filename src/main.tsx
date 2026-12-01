import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// `@platform` points at src/platform/<target> — chosen at build time (see vite.config.ts).
import platform from '@platform';
import App from './App';
import { configureStorage } from './game/storage';
import { PlatformProvider } from './platform/PlatformContext';
import './styles/fonts.css';
import './styles/base.css';
import './themes/pocket/pocket.css';
import './themes/toy/toy.css';

platform.init();
configureStorage(platform.storage);
document.documentElement.dataset.platform = platform.id;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PlatformProvider platform={platform}>
      <App />
    </PlatformProvider>
  </StrictMode>
);
