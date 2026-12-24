import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { AuthProvider } from './auth/AuthContext';
import { Toaster } from './components/Toaster';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MoneyProvider } from './money';
import './styles/global.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary where="Banker’s Table">
      <BrowserRouter>
        <MoneyProvider>
          <AuthProvider>
            <Toaster>
              <App />
            </Toaster>
          </AuthProvider>
        </MoneyProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>,
);
