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
    refetchInterval: (q) => q.state.data?.sharing?.track ? 10000 : 30000,
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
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
    <>
    <SyncPanel data={(sheet.data as (Sheet & {syncAudit?: Audit})|undefined)?.syncAudit} failed={sheet.isError}/>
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
    </>
  );
}

type Audit = {
  monitor?: {scan?:{checked:number;sessions:number;points:number};checked:number;reason:string;due:number;attempts:number;recovered:number};
  online:boolean; stale:boolean; available:boolean; received?:number;
  rows:Array<{id:string;name:string;checked?:number;archived:boolean;pending:string[];
    fields:Record<string,{state:string;at?:number;changed?:number}>}>
};
const date=(t?:number)=>t?new Date(t).toLocaleString("pt-BR",{timeZone:"America/Fortaleza"}):"—";
function SyncPanel({data,failed}:{data?:Audit;failed:boolean}){
  if(!data&&!failed)return null;
  const issues=data?.rows.filter(r=>!r.archived&&(!r.checked||r.pending.length||r.checked!==data.received))||[];
  const notice=failed?"Falha ao consultar o portal. A página tentará novamente.":
    !data?.available?"Salvamento indisponível. Aguardando o coletor.":
    data.stale?"Sem envio da ficha há mais de 2 minutos. Exibindo histórico.":
    !data.online?"Servidor sem sinal recente. Exibindo a última conferência.":
    issues.length?issues.length+" ficha(s) com pendências na última coleta.":
    data.rows.some(r=>!r.archived)?"Sem pendência prioritária na última coleta.":"Sem ficha atual para conferir.";
  return <section aria-label="Conferência automática" className="mx-auto max-w-6xl px-4 pt-5">
    <details className="rounded border border-white/15 bg-black/20 p-4">
      <summary className="cursor-pointer text-sm">
        <strong className="mr-3">Conferência automática</strong>
        <span className={failed||!data?.available||data.stale||!data.online||issues.length?"text-amber-300":"text-emerald-300"}>{notice}</span>
        <span className="block mt-1 text-xs opacity-80">Último envio · {date(data?.received)} · Ver campo por campo</span>
      </summary>
      {data?.monitor&&<div className="mt-3 rounded border border-white/10 p-3 text-sm">
        <strong>Monitor de fichas</strong> · Revisão em {date(data.monitor.checked)}
        {data.monitor.reason&&<p>{data.monitor.reason} · {!data.monitor.due?"Aguardando novos dados do jogo":data.monitor.due<=Date.now()?"Aguardando nova leitura do coletor":"Nova tentativa a partir de "+date(data.monitor.due)}</p>}
        {data.monitor.scan&&<p>Revisão dos arquivos da conta em {date(data.monitor.scan.checked)} · {data.monitor.scan.sessions} sessões completas · {data.monitor.scan.points} registros com contadores. Só entram na ficha os registros associados a esta vida.</p>}
        {data.monitor.recovered>0&&<p>Última recuperação de dados em {date(data.monitor.recovered)}</p>}
        <p className="mt-1 text-xs">A revisão usa os registros desta vida. Campos sem evidência continuam sem leitura. O tempo real soma intervalos de presença registrados.</p>
      </div>}
      <p className="my-3 text-xs">Horários de Fortaleza. Conferido indica valor igual ao recebido. Preservado indica dado anterior sem nova confirmação. Um registro do jogo pode ser anterior ao envio. Zero é registrado quando o jogo informa o valor. Sem registro confirmado indica que nenhum título chegou à ficha. Traços não identificados podem estar ausentes ou fora do catálogo.</p>
      {data?.rows.map(r=><details key={r.id} className="border-t border-white/10 py-2 text-sm">
        <summary className="cursor-pointer">{r.name} {r.archived?"· Histórico":""} · {date(r.checked)}
          {!r.checked?" · Aguardando conferência":r.pending.length?" · Verificar "+r.pending.slice(0,6).join(", ")+(r.pending.length>6?" e mais "+(r.pending.length-6):""):""}</summary>
        <div className="overflow-x-auto"><table className="w-full text-left text-xs">
          <thead><tr>{["Campo","Resultado","Última confirmação","Última alteração observada"].map(t=><th key={t} className="p-2">{t}</th>)}</tr></thead>
          <tbody>{Object.entries(r.fields).map(([k,v])=><tr key={k} className="border-t border-white/10">
            <th className="p-2">{k}</th><td className={r.pending.includes(k)?"text-amber-300":""}>{v.state}</td>
            <td className="p-2">{date(v.at)}</td><td>{date(v.changed)}</td>
          </tr>)}</tbody>
        </table></div>
      </details>)}
    </details>
  </section>;
}

