import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import {initDb} from 'lib/db';
import {applyThemeKey} from 'lib/themeTokens';
import './styles/globals.css';

async function bootstrap() {
  const data = await initDb();
  const ledger =
    data.ledgers.find((l) => l.id === data.meta.currentLedgerId) || data.ledgers[0];
  applyThemeKey(ledger.themeKey);

  if (document.body.clientWidth >= 500) {
    const cover = document.createElement('div');
    const img = document.createElement('img');
    cover.style.position = 'fixed';
    cover.style.zIndex = '999';
    cover.style.width = '100%';
    cover.style.height = '100%';
    cover.style.left = '0';
    cover.style.top = '0';
    cover.style.background = 'rgba(0,0,0,0.33)';
    img.src = '422ad31773e254a9be25f430a154059c.png';
    img.style.position = 'fixed';
    img.style.top = '50%';
    img.style.left = '50%';
    img.style.transform = 'translate(-50%,-50%)';
    cover.appendChild(img);
    document.body.appendChild(cover);
  }

  const rootEl = document.getElementById('root');
  if (!rootEl) return;
  const root = createRoot(rootEl);
  root.render(<App />);
}

void bootstrap();
