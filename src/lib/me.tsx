import { createContext, useContext, useEffect, useState } from 'react';
import { getAuthToken, getMe } from '@/lib/api';
import type { ProfileRes } from '@/lib/types';

interface MeContextValue {
  me: ProfileRes | null;
  loading: boolean;
  refresh: () => Promise<ProfileRes | null>;
}

const MeContext = createContext<MeContextValue>({
  me: null,
  loading: true,
  refresh: async () => null,
});

export function MeProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<ProfileRes | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh(): Promise<ProfileRes | null> {
    try {
      const user = await getMe();
      setMe(user);
      return user;
    } catch {
      setMe(null);
      return null;
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!getAuthToken()) {
      setLoading(false);
      return;
    }
    void refresh();
  }, []);

  return <MeContext.Provider value={{ me, loading, refresh }}>{children}</MeContext.Provider>;
}

export function useMe() {
  return useContext(MeContext);
}
