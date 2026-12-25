import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { z } from 'zod';
import { App } from './app/App';
import './styles.css';
import { SessionProvider } from './features/auth/SessionProvider';

// The page's security policy blocks generated code, so zod should not try to use it.
z.config({ jitless: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode><BrowserRouter><SessionProvider><App /></SessionProvider></BrowserRouter></StrictMode>
);
