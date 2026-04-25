import { createContext, useContext, useMemo, useState } from 'react';

const DashboardSearchContext = createContext(null);

export function DashboardSearchProvider({ children }) {
  const [searchQuery, setSearchQuery] = useState('');
  const value = useMemo(() => ({ searchQuery, setSearchQuery }), [searchQuery]);
  return <DashboardSearchContext.Provider value={value}>{children}</DashboardSearchContext.Provider>;
}

export function useDashboardSearch() {
  const ctx = useContext(DashboardSearchContext);
  if (!ctx) {
    return { searchQuery: '', setSearchQuery: () => {} };
  }
  return ctx;
}
