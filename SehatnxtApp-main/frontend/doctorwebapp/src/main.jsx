import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './index.css';
import App from './App.jsx';
import { UserRoleProvider } from './context/UserRoleContext.jsx';
import { GlobalDataProvider } from './context/GlobalDataContext.jsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <UserRoleProvider>
        <GlobalDataProvider>
          <App />
        </GlobalDataProvider>
      </UserRoleProvider>
    </QueryClientProvider>
  </StrictMode>
);
