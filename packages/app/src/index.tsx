import '@backstage/cli/asset-types';
import ReactDOM from 'react-dom/client';
import App from './App';
import '@backstage/ui/css/styles.css';

// HACK Browsers only expose crypto.randomUUID on HTTPS or localhost.
if (!globalThis.crypto.randomUUID) {
  globalThis.crypto.randomUUID = () =>
    '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c =>
      (
        +c ^
        (globalThis.crypto.getRandomValues(new Uint8Array(1))[0] &
          (15 >> (+c / 4)))
      ).toString(16),
    ) as ReturnType<Crypto['randomUUID']>;
}

ReactDOM.createRoot(document.getElementById('root')!).render(App.createRoot());
