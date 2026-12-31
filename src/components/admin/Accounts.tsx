import {useState} from "react";
import {useMutation,useQuery,useQueryClient} from "@tanstack/react-query";
import {post,store} from "@/lib/local";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {GRANTABLE_ROLES,ROLE_LABEL} from "@/lib/roles";
import {toast} from "sonner";
type Person={monitor?:{checked:number,reason:string,recovered:number,attempts:number,due:number},id:string,email:string,nickname:string,character_name:string|null,created_at:string,card?:{nick:string,skill:string,stage:string},owner:boolean,roles:string[],active:boolean,blocked:boolean,seen:number,logins:number[],steam?:string,players:{name:string,user:string,dead:boolean}[]};
const fmt=(v:number|string)=>v?new Date(v).toLocaleString("pt-BR",{timeZone:"America/Fortaleza"}):"Sem registro";
const normalize=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
export function Accounts(){
 const client=useQueryClient();
 const [term,search]=useState(""),[id,select]=useState(""),[filter,setFilter]=useState("Todas");
 const q=useQuery({queryKey:["admin","accounts"],queryFn:async()=>(await post<Person[]>({rpc:"accounts"})).data,refetchInterval:30000});
 const update=useMutation({mutationFn:async(v:Record<string,string>)=>{
 if(v.role){const row={user_id:id,role:v.role};if(v.op==="grant")await store.from("user_roles").insert(row);else await store.from("user_roles").delete().match(row);}
 else await post({rpc:"manage_account",value:{...v,id}});
 },onSuccess:async()=>{toast.success("Conta atualizada.");await client.invalidateQueries({queryKey:["admin"]})},onError:()=>toast.error("Não foi possível atualizar. Confira o apelido e as permissões.")});
 if(q.isError)return <Button onClick={()=>q.refetch()}>Tentar carregar contas novamente</Button>;
 if(!q.data)return <p>Buscando contas…</p>;
 const u=q.data.find(p=>p.id===id);
 if(u)return <div className="grid gap-5 lg:grid-cols-2">
 <div className="space-y-4"><Button variant="outline" onClick={()=>select("")}>← Todas as contas</Button>
 <h2 className="text-3xl">{u.nickname}</h2><p className="break-all">{u.email} · {u.owner?"Proprietário":u.blocked?"Suspensa":u.active?"Sessão válida":"Sem sessão"}</p>
 <p>Cadastro em {fmt(u.created_at)}<br/>Última atividade em {fmt(u.seen)}</p>
 <details><summary className="cursor-pointer text-ops">Últimos acessos pelo Google</summary>{u.logins.length?u.logins.map(d=><p key={d}>{fmt(d)}</p>):"Sem registro"}</details>
 <h3 className="text-xl">{u.steam?"Personagens · Steam ••••"+u.steam:"Steam sem vínculo"}</h3>
 {u.monitor&&<div className="border border-white/15 p-3"><b>Monitor de fichas</b><p>{u.monitor.reason||"Sem pendência prioritária"} · {fmt(u.monitor.checked)}</p>
 {u.monitor.due>0&&<p>Releituras solicitadas e recebidas nesta ocorrência · {u.monitor.attempts}</p>}
 {u.monitor.recovered>0&&<p>Última recuperação · {fmt(u.monitor.recovered)}</p>}</div>}
 {u.players.map((p,i)=><p key={i} className="border-b border-border pb-2">{p.name} · {p.user} · {p.dead?"Morto":"Vivo"}</p>)}
 {!u.owner&&<div className="flex flex-wrap gap-2">{GRANTABLE_ROLES.map(role=>{
 const has=u.roles.includes(role),label=(has?"Remover ":"Conceder ")+ROLE_LABEL[role];
 return <Button key={role} disabled={update.isPending} variant="outline" onClick={()=>confirm(label+" para "+u.email+"?")&&update.mutate({op:has?"remove":"grant",role})}>{label}</Button>})}
 <Button variant="outline" disabled={!u.active||update.isPending} onClick={()=>confirm("Encerrar todas as sessões desta conta?")&&update.mutate({op:"logout"})}>Encerrar sessões</Button>
 <Button variant="destructive" disabled={update.isPending} onClick={()=>confirm((u.blocked?"Reativar ":"Suspender acesso ao portal de ")+u.email+"?")&&update.mutate({op:u.blocked?"restore":"block"})}>{u.blocked?"Reativar":"Suspender acesso"}</Button></div>}</div>
 <form key={u.id} className="panel space-y-4 p-5" onSubmit={e=>{e.preventDefault();update.mutate({...Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>,op:"edit"})}}>
 <h3 className="text-2xl">Editar perfil</h3>
 {([["nickname","Apelido no portal",u.nickname,40],["character_name","Personagem no perfil",u.character_name,60],["nick","Nome no cartão público",u.card?.nick,60],["skill","Especialidade",u.card?.skill,180],["stage","Experiência",u.card?.stage,100]] as const).slice(0,u.card?5:2).map(([k,label,v,max])=><label className="block" key={k}>{label}<Input name={k} defaultValue={v||""} maxLength={max} required={k==="nickname"||k==="nick"}/></label>)}
 <Button disabled={update.isPending}>Salvar perfil</Button></form></div>;
 const rows=q.data.filter(p=>(filter==="Todas"||(filter==="Com sessão"?p.active:p.blocked))&&normalize([p.nickname,p.email,p.card?.nick,p.character_name,...p.players.flatMap(x=>[x.name,x.user])].join(" ")).includes(normalize(term.trim())));
 return <div className="space-y-4">
 <section className="border border-white/15 p-4"><h3 className="text-xl">Monitor de fichas</h3>
 <p>Revisão automática a cada 30 segundos enquanto o portal está em execução.</p>
 {q.data.filter(p=>p.steam).map(p=><button key={p.id} onClick={()=>select(p.id)} className="block w-full text-left border-b border-white/10 py-2">{p.nickname} · {p.monitor?fmt(p.monitor.checked):"Aguardando revisão"} · <span className="text-amber-300">{p.monitor?.reason|| (p.monitor?"Sem pendência prioritária":"")}</span></button>)}</section>
 <div className="flex flex-wrap gap-2">{["Todas","Com sessão","Suspensas"].map(f=><Button key={f} variant={f===filter?"default":"outline"} onClick={()=>setFilter(f)}>{f}</Button>)}</div>
 <Input aria-label="Buscar conta" placeholder="Nome, e-mail, apelido ou personagem" value={term} onChange={e=>search(e.target.value)}/>
 <p className="text-sm text-muted-foreground">{rows.length} conta(s) · Uma sessão válida pode continuar aberta após sair do site. Horários de Fortaleza.</p>
 {rows.map(p=><button className="panel flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left hover:border-ops" key={p.id} onClick={()=>select(p.id)}><span className="break-all"><strong>{p.nickname}</strong><br/>{p.email}</span><span className="text-sm">{p.blocked?"Suspensa":p.owner?"Proprietário":p.active?"Sessão válida":"Sem sessão"} · {fmt(p.seen)}</span><span className="text-ops">Abrir perfil →</span></button>)}</div>
}
