import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/inter/opsz.css';
import '@fontsource-variable/nunito/wght.css';
import './index.css';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { LISTS } from './lib/api';
import { AWAY, onLists, startSync } from './lib/phone';
import { keepPages } from './lib/shell';

// Neither the program on this computer nor the copy on the phone needs the internet, so nothing waits for it.
const client = new QueryClient({ defaultOptions: { queries: { retry: AWAY ? 0 : 1, networkMode: 'always' }, mutations: { networkMode: 'always' } } });

if (AWAY) {
  document.documentElement.classList.add('away');
  onLists((lists) => LISTS.forEach((name) => client.setQueryData([name], lists[name])));
  startSync();
  keepPages();
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <ErrorBoundary whole><App /></ErrorBoundary>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
