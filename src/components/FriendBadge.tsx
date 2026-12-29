import { store } from "@/lib/local";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";

export const db = store;
export type Pair = { sender: string; recipient: string; accepted: boolean };
export function useFriends() {
  const id = useAuth().user?.id;
  return useQuery({
    queryKey: ["friends", id],
    enabled: !!id,
    refetchInterval: 15000,
    retry: false,
    queryFn: async () => {
      const { data, error } = await db
        .from("carcara_friends")
        .select("sender,recipient,accepted")
        ;
      if (error) throw error;
      return data as Pair[];
    },
  });
}
export function FriendBadge() {
  const id = useAuth().user?.id;
  const n = useFriends().data?.filter((f) => f.recipient === id && !f.accepted).length;
  return n ? (
    <span className="bg-alert px-2 text-black" aria-live="polite">
      {n} pedido(s)
    </span>
  ) : null;
}
