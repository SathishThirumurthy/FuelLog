import React          from 'react';
import ReactDOM       from 'react-dom/client';
import App            from './App';
import AdminApp       from './admin/AdminApp';
import ErrorBoundary  from './components/ErrorBoundary';
import './styles/global.css';
import './utils/chartSetup';

// Route /admin (case-insensitive) to AdminApp, everything else to App
const isAdmin = window.location.pathname.toLowerCase() === '/admin';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      {isAdmin ? <AdminApp /> : <App />}
    </ErrorBoundary>
  </React.StrictMode>
);
