import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import { UserRoleProvider } from './context/UserRoleContext.jsx';
import { GlobalDataProvider } from './context/GlobalDataContext.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <UserRoleProvider>
      <GlobalDataProvider>
        <App />
      </GlobalDataProvider>
    </UserRoleProvider>
  </StrictMode>
);
