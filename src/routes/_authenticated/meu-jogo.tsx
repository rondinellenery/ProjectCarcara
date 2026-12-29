import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Survivor, FriendProfile, type Sheet, type RequestData } from "@/components/Survivor";
import { useFriends, db } from "@/components/FriendBadge";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/meu-jogo")({
  head: () => ({
    meta: [
      { title: "Área do sobrevivente — Carcará do Sertão" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Game,
});
async function request(input: RequestData, uid: string): Promise<Sheet> {
  const res = await fetch("/api/meu-jogo", {
    method: "POST",
    headers: {
      "X-Conta": uid,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
  if (res.status === 403) throw Error("Entre novamente para verificar sua sessão.");
  if (!res.ok || !res.headers.get("content-type")?.includes("application/json"))
    throw Error("Não foi possível acessar a ficha. Verifique a sessão e a integração do servidor.");
  return res.json();
}
function Game() {
  const { userId } = Route.useRouteContext();
  const client = useQueryClient();
  const key = ["meu-jogo", userId];

  const target = new URLSearchParams(window.location.search).get("visita");
  const visit = useQuery({queryKey:["visit-friend",userId,target],queryFn:()=>request({action:"visit",target:target!},userId),enabled:!!target,refetchInterval:10000,retry:false});
  const [status, setStatus] = useState(() =>
    new URLSearchParams(window.location.search).get("steam"),
  );
  const sheet = useQuery({
    queryKey: key,
    queryFn: () => request({ action: "read" }, userId),
    refetchInterval: 30000,
    retry: false,
  });
  const update = useMutation({
    mutationFn: (data: RequestData) => request(data, userId),
    onSuccess: (data) => {
      if (data.url) {
        window.location.assign(data.url);
        return;
      }

      setStatus(null);
      client.setQueryData(key, data);
    },
  });
  const { user } = useAuth();
  const friends = useFriends();
  const cards = useQuery({
    queryKey: ["cards", userId],
    queryFn: async () => (await db.from("carcara_cards").select("*").order("nick")).data,
    refetchInterval: 15000,
    retry: false,
  });
  const directory = useQuery({
    queryKey: ["directory", userId],
    queryFn: async () => (await db.from("carcara_directory").select("*")).data,
    refetchInterval: 15000,
    retry: false,
  });
  const profile = useQuery({
    queryKey: ["profile", userId],
    queryFn: async () => (await db.from("profiles").select("*").eq("id", userId).single()).data,
  });
  if (!user || user.id !== userId) return <p className="p-10">Verificando sessão…</p>;
  if(target) return <FriendProfile profile={visit.isError?undefined:visit.data?.sharedProfile} loading={visit.isLoading} error={visit.isError?"Ficha indisponível: é necessário ter uma amizade aceita.":undefined}/>;
  return (
    <Survivor
      key={userId}
      uid={userId}
      profile={profile.data}
      admin={user.admin}
      email={user.email}
      data={sheet.data}
      status={status}
      busy={update.isPending}
      loading={sheet.isFetching}
      error={sheet.error?.message || update.error?.message}
      friends={friends.data}
      cards={cards.data}
      directory={directory.data}
      socialError={friends.isError || cards.isError || directory.isError}
      refresh={() => {
        void sheet.refetch();
        void cards.refetch();
        void directory.refetch();
        void friends.refetch();
      }}
      save={async (input) => {
        try {
          await update.mutateAsync(input);
          return true;
        } catch {
          return false;
        }
      }}
      social={async (action, card) => {
        try {
          const pair = friends.data?.find((p) => p.sender === card.id || p.recipient === card.id);
          if (action === "share") await db.from("carcara_cards").upsert({ ...card, id: userId });
          else if (action === "hide") await db.from("carcara_cards").delete().eq("id", userId);
          else if (action === "invite")
            await db.from("carcara_friends").insert({ sender: userId, recipient: card.id });
          else if (pair) {
            const match = { sender: pair.sender, recipient: pair.recipient };
            if (action === "accept")
              await db.from("carcara_friends").update({ accepted: true }).match(match);
            else await db.from("carcara_friends").delete().match(match);
          } else return false;
          await Promise.all([friends.refetch(), cards.refetch(), directory.refetch()]);
          toast.success("Comunidade atualizada.");
          return true;
        } catch {
          toast.error("Não foi possível salvar. Confira o apelido e os pedidos atuais.");
          return false;
        }
      }}
    />
  );
}
