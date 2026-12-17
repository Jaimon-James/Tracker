import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { db } from './db/db';
import { ensureSeedData } from './db/seed';
import { requestPersistentStorage } from './lib/storage';
import './styles/global.css';

ensureSeedData(db).catch((error: unknown) => {
  console.error('Could not prepare the database', error);
});

// Ask the browser not to clear app data under storage pressure.
requestPersistentStorage().catch(() => undefined);

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Missing #root element in index.html');

createRoot(rootElement).render(
  <StrictMode>
    {/* Catches failures outside a screen, e.g. when the database can't be opened. */}
    <ErrorBoundary fullPage>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
