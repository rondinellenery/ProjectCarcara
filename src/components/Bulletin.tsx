import {Link} from "@tanstack/react-router";
import type {Tables} from "@/lib/schema";
import {CalendarDays,Pin,ArrowUpRight} from "lucide-react";
type Post=Tables<"news">;
const date=(x:Post)=>x.event_at?Date.parse(x.event_at+"-03:00"):0;
export function EventDate({item}:{item:Post}){
 return item.event_at?<p className="my-3 flex items-center gap-2 text-sm font-semibold text-alert"><CalendarDays size={17}/>{new Date(date(item)).toLocaleString("pt-BR",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Fortaleza"})} · Fortaleza</p>:null;
}
export function Cover({item,full=false}:{item:Post;full?:boolean}){
 return item.image_path?<img loading="lazy" src={"/api/dados/imagem?nome="+encodeURIComponent(item.image_path)} alt={item.image_alt||""} className={full?"mt-5 w-full rounded-sm":"aspect-video w-full object-cover transition-transform group-hover:scale-[1.02]"}/>:null;
}
export function Bulletin({posts,compact=false}:{posts:Post[],compact?:boolean}){
 return <>{["noticias","eventos"].map(key=>{
 const events=key==="eventos",title=events?"Eventos":"Notícias";
 const list=posts.filter(p=>(p.category==="Eventos")===events);
 const now=Date.now();
 if(events)list.sort((a,b)=>{
 const pastA=date(a)<now,pastB=date(b)<now;
 return Number(pastA)-Number(pastB)||Number(b.pinned)-Number(a.pinned)||(pastA?date(b)-date(a):date(a)-date(b));
 });
 if(compact&&!list.length)return null;
 return <section key={key} id={key} className="scroll-mt-32 space-y-4 pt-4">
 <div className="flex items-center justify-between border-b border-border pb-3"><h2 className="text-3xl font-bold">{title}</h2>{compact&&<Link to="/noticias" hash={key} className="text-sm text-ops">Ver {title.toLowerCase()} →</Link>}</div>
 {!list.length&&<p className="text-muted-foreground">{events?"Nenhum evento anunciado.":"Nenhuma notícia publicada."}</p>}
 <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{(compact?list.slice(0,3):list).map(n=><Link key={n.id} to="/noticias/$slug" params={{slug:n.slug}} className="panel group overflow-hidden transition-colors hover:border-ops">
 <Cover item={n}/><div className="space-y-2 p-5">
 <div className="field-label flex items-center gap-2 text-ops">{n.pinned&&<Pin size={14}/>}{events?(date(n)?date(n)<now?"Data passada":"Próximo evento":"Evento"):n.category}{!events&&n.published_at&&" · "+new Date(n.published_at).toLocaleDateString("pt-BR",{timeZone:"America/Fortaleza"})}<ArrowUpRight className="ml-auto size-4"/></div>
 <h3 className="break-words text-2xl font-semibold">{n.title}</h3><EventDate item={n}/><p className="line-clamp-3 break-words text-sm leading-relaxed text-muted-foreground">{n.excerpt||n.body}</p>
 </div></Link>)}</div></section>})}</>;
}
