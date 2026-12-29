import { createContext, useContext, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type Account, current } from "@/lib/local";
const Context = createContext<{
  user: Account | null;
  roles: Account["roles"];
  isAdmin: boolean;
  isOwner: boolean;
  loading: boolean;
  signOut: () => Promise<void>;
} | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const cache = useQueryClient();
  const q = useQuery({
    queryKey: ["account"],
    queryFn: current,
    enabled: typeof window !== "undefined",
    retry: false,
  });
  const user = q.data?.user ?? null;
  async function signOut() {
    const r = await fetch("/api/conta/sair", { method: "POST" });
    if (!r.ok) throw Error("Não foi possível sair");
    cache.clear();
    window.location.replace("/auth");
  }
  return (
    <Context.Provider
      value={{
        user,
        roles: user?.roles ?? [],
        isAdmin: !!user?.admin,
        isOwner: !!user?.owner,
        loading: q.isPending,
        signOut,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useAuth() {
  const ctx = useContext(Context);
  if (!ctx) throw Error("Sessão indisponível");
  return ctx;
}
