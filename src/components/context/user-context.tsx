import { useRouter } from "@tanstack/react-router";
import React, { useEffect } from "react";
import globalServices from "#/api/global";
import type { User } from "#/api/user-api";

type UserContextProps = {
  user: User | null;
};

const UserContext = React.createContext<UserContextProps | null>(null);

export function useUser() {
  const context = React.useContext(UserContext);
  if (!context) {
    throw new Error("useUser must be used within a UserContext.");
  }
  return context;
}

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const router = useRouter();

  useEffect(() => {
    async function loadUser() {
      const { data } = await globalServices.user.me();
      setUser(data);
      setLoading(false);
    }
    loadUser();
  }, []);

  const contextValue = React.useMemo<UserContextProps>(
    () => ({
      user,
      loading,
    }),
    [user, loading],
  );

  return (
    <UserContext.Provider value={contextValue}>{children}</UserContext.Provider>
  );
}
