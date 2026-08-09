import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/axios';

const StoreContext = createContext({ storeName: 'أبو حفصة ستور' });

export function StoreProvider({ children }) {
  const [storeName, setStoreName] = useState('أبو حفصة ستور');

  useEffect(() => {
    api
      .get('/settings/public')
      .then((res) => {
        if (res.data?.storeName) setStoreName(res.data.storeName);
      })
      .catch(() => {});
  }, []);

  return <StoreContext.Provider value={{ storeName }}>{children}</StoreContext.Provider>;
}

export const useStore = () => useContext(StoreContext);
