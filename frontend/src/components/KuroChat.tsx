import { useEffect, useRef, useState } from 'react';
import './KuroChat.css';

type Product={id:string;nombre:string;precio:number;imagenUrl:string;disponible:boolean;limitePedido:number};
type Context={presupuesto:number|null;categoria:string|null;preferencia:string};
type Message={role:'user'|'assistant';text:string;products?:Product[]};
const welcome:Message={role:'assistant',text:'¡Hola! Soy Kuro, tu mozo virtual. ¿Qué te provoca hoy?'};
const money=(n:number)=>new Intl.NumberFormat('es-PE',{style:'currency',currency:'PEN'}).format(n);
function Mascot(){return <svg viewBox="0 0 80 80" width="48" height="48" aria-hidden="true"><path d="M17 36L12 17 32 27H48L68 17 63 36" fill="#24211e" stroke="#d4af37" strokeWidth="2"/><ellipse cx="40" cy="49" rx="29" ry="24" fill="#24211e" stroke="#d4af37" strokeWidth="2"/><path d="M23 28V19C8 8 30 0 40 9 53-2 72 9 57 19V28Z" fill="#fff3dc" stroke="#d4af37" strokeWidth="2"/><ellipse cx="29" cy="45" rx="4" ry="5" fill="#e8c779"/><ellipse cx="51" cy="45" rx="4" ry="5" fill="#e8c779"/><path d="M36 53L44 53 40 57Z" fill="#efb2a4"/><path d="M32 59Q40 65 48 59" fill="none" stroke="#fff3dc" strokeWidth="2"/><path d="M13 51L23 53M57 53L67 51" stroke="#fff3dc" strokeWidth="2"/></svg>}
export function KuroChat({api,qrId,hidden,products,onSelect,inline=false}:{api:string;qrId:string;hidden:boolean;inline?:boolean;products:Product[];onSelect:(id:string)=>void}){
 const [open,setOpen]=useState(false),[invite,setInvite]=useState(true),[messages,setMessages]=useState<Message[]>([welcome]),[draft,setDraft]=useState(''),[context,setContext]=useState<Context|null>(null),[busy,setBusy]=useState(false);
 const request=useRef<AbortController|null>(null),end=useRef<HTMLDivElement>(null);
 useEffect(()=>{const timer=window.setTimeout(()=>setInvite(false),9000);return ()=>window.clearTimeout(timer)},[]);
 useEffect(()=>()=>request.current?.abort(),[]);
 useEffect(()=>{if(open&&!hidden)end.current?.scrollIntoView({block:'nearest'});},[messages,busy,open,hidden]);
 async function send(value:string){
  const text=value.trim();if(!text||request.current||hidden)return;
  const controller=new AbortController();request.current=controller;setBusy(true);setDraft('');setMessages(m=>[...m,{role:'user',text}]);
  const timer=window.setTimeout(()=>controller.abort(),14000);
  try{
   const r=await fetch(api+'/publico/carta/'+encodeURIComponent(qrId)+'/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({texto:text,contexto:context}),signal:controller.signal});
   if(!r.ok)throw Error('chat');const d=await r.json();if(typeof d.respuesta!=='string')throw Error('response');
   if(request.current!==controller)return;
   setContext(d.contexto??null);setMessages(m=>[...m,{role:'assistant',text:d.respuesta,products:Array.isArray(d.productos)?d.productos:[]}]);
  }catch{if(request.current===controller)setMessages(m=>[...m,{role:'assistant',text:'No pude responder ahora. Puedes seguir usando la carta o volver a intentarlo.'}]);}
  finally{window.clearTimeout(timer);if(request.current===controller){request.current=null;setBusy(false);}}
 }
 function reset(){request.current?.abort();request.current=null;setBusy(false);setContext(null);setMessages([welcome]);setDraft('');}
 if(hidden)return null;
 return <aside className={"kuro-chat"+(inline?" kuro-inline":"")} aria-label="Asistente Kuro">
 {!inline&&!open&&invite&&<div className="kuro-invite">¿No sabes qué pedir? Tu mozo virtual puede ayudarte.<button type="button" aria-label="Cerrar invitación" onClick={()=>setInvite(false)}>×</button></div>}
 {!open?<button type="button" className="kuro-launch" aria-label="Abrir chatbot Kuro" onClick={()=>{setOpen(true);setInvite(false)}}><Mascot/><span>Kuro</span></button>:<section className="kuro-panel" aria-label="Conversación con Kuro" onKeyDown={e=>{if(e.key==='Escape')setOpen(false)}}>
 <header className="kuro-head"><Mascot/><div><strong>Kuro</strong><small>Tu mozo virtual</small></div><button type="button" onClick={reset} aria-label="Reiniciar conversación">↻</button><button type="button" onClick={()=>setOpen(false)} aria-label="Minimizar chatbot" title="Minimizar chatbot">−</button></header>
 <div className="kuro-history" role="log" aria-live="polite">{messages.map((m,i)=><div key={i} className={'kuro-message '+m.role}><p>{m.text}</p>{m.products?.map(p=>{const current=products.find(x=>x.id===p.id);return <article key={p.id} className="kuro-product">{p.imagenUrl&&<img src={p.imagenUrl} alt="" loading="lazy" referrerPolicy="no-referrer"/>}<div><strong>{p.nombre}</strong><small>{money(current?.precio??p.precio)}</small><button type="button" disabled={!current?.disponible||!current.limitePedido} onClick={()=>{setOpen(false);onSelect(p.id)}}>Ver y agregar</button></div></article>})}</div>)}{busy&&<p className="kuro-wait" role="status">Kuro está pensando…</p>}<div ref={end}/></div>
 {messages.length===1&&<div className="kuro-quick">{['¿Qué me recomiendas?','Tengo 40 lucas'].map(t=><button key={t} type="button" disabled={busy} onClick={()=>void send(t)}>{t}</button>)}</div>}
 <form className="kuro-form" onSubmit={e=>{e.preventDefault();void send(draft)}}><input aria-label="Mensaje para Kuro" placeholder="Escribe tu consulta…" maxLength={500} value={draft} onChange={e=>setDraft(e.target.value)}/><button type="submit" disabled={busy||!draft.trim()}>Enviar</button></form>
 <small className="kuro-note">Confirma alergias con el personal. Kuro no realiza pagos.</small>
 </section>}
 </aside>;
}
