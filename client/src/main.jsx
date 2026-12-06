import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/base.css';
import './styles/layout.css';
import './styles/auth.css';
import './styles/dashboard.css';
import './styles/catalog.css';
import './styles/circulation.css';
import './styles/reports.css';
import './styles/letters.css';
import './styles/accounts.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
