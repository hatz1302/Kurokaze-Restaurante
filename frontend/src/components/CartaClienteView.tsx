import './CartaSignature.css';
import { ComprobanteQR, type DatosComprobanteQR } from './ComprobanteQR';
import { ArrowLeft, ArrowUpRight, Search, ShoppingBag, ReceiptText, MapPin } from 'lucide-react';
import { IlustracionPlato } from './IlustracionPlato';
import { KuroChat } from './KuroChat';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';

type Producto = { id:string; nombre:string; precio:number; categoria:string; descripcion:string; imagenUrl:string; disponible:boolean; limitePedido:number };
type Carta = { mesa:{codigo:string;piso:number}; productos:Producto[] };
const API = (import.meta.env.VITE_API_URL || ('http://' + window.location.hostname + ':4000/api')).replace(/\/$/, '');
const soles = (n:number) => new Intl.NumberFormat('es-PE',{style:'currency',currency:'PEN'}).format(n);

type MetodoPago = 'Yape' | 'Plin' | 'Tarjeta' | 'Efectivo';
const opcionesPago: {nombre:MetodoPago; descripcion:string; sigla:string; color:string}[] = [
 {nombre:'Yape',descripcion:'Billetera digital',sigla:'Y',color:'#742284'},
 {nombre:'Plin',descripcion:'Billetera digital',sigla:'P',color:'#007d86'},
 {nombre:'Tarjeta',descripcion:'Crédito o débito',sigla:'T',color:'#344563'},
 {nombre:'Efectivo',descripcion:'Confirmación presencial por caja',sigla:'S/',color:'#42744b'},
];
type PedidoSeguimiento={id:string;codigo:string;estado:string;items:{nombre:string;cantidad:number;nota?:string}[];totalCentimos:number;fecha:string;cerrado:boolean;metodo?:MetodoPago|null;comprobante?:Omit<DatosComprobanteQR,'totalCentimos'|'metodo'|'fecha'>};
const claveSeguimiento=(qrId:string)=>'kurokaze:seguimiento:v1:'+qrId;
function recuperarClaves(qrId:string|undefined):string[]{
 try{const v=JSON.parse(localStorage.getItem(claveSeguimiento(qrId||''))||'[]');return Array.isArray(v)?v.filter((k:unknown)=>typeof k==='string'&&/^[a-zA-Z0-9_-]{32,80}$/.test(k)).slice(-30):[];}catch{return [];}
}
function Seguimiento({qrId,claves,volver}:{qrId:string;claves:string[];volver:()=>void}){
 const [pedidos,setPedidos]=useState<PedidoSeguimiento[]>([]);
 const [error,setError]=useState(false);
 const [cargando,setCargando]=useState(true);
 useEffect(()=>{
  const controller=new AbortController();let timer:number|undefined;
  async function consultar(){
   try{
    const r=await fetch(API+'/publico/carta/'+encodeURIComponent(qrId)+'/seguimiento',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({claves}),cache:'no-store',signal:controller.signal});
    if(!r.ok)throw Error('Seguimiento no disponible');
    const d=await r.json();if(!Array.isArray(d.pedidos))throw Error('Respuesta inválida');
    if(!controller.signal.aborted){setPedidos(d.pedidos);setError(false);}
   }catch{if(!controller.signal.aborted)setError(true);}
   finally{if(!controller.signal.aborted){setCargando(false);timer=window.setTimeout(()=>void consultar(),5000);}}
  }
  if(claves.length)void consultar();
  return ()=>{controller.abort();window.clearTimeout(timer);};
 },[qrId,claves]);
 const etapas=['CONFIRMADO','EN_PREPARACION','LISTO','ENTREGADO'];
 const etiquetas=['Pago confirmado','En preparación','Pedido listo','Pedido entregado'];
 return <section className="signature-tracking space-y-4 max-w-2xl mx-auto">
 <button onClick={volver} className="!bg-stone-900 !text-white rounded-xl px-4 py-2">← Volver a la carta</button>
 <h1 className="text-2xl font-bold !text-stone-900">Mis pedidos</h1>
 <p className="text-sm text-stone-600">Consulta tus pedidos de este navegador. Actualización automática cada 5 segundos.</p>
 {error&&<p role="alert" className="rounded-xl bg-amber-100 p-4">No se pudo actualizar el seguimiento. Reintentaremos automáticamente; los estados mostrados pueden estar desactualizados.</p>}
 {claves.length===0?<p>No tienes pedidos digitales guardados.</p>:cargando?<p role="status">Consultando tus pedidos…</p>:!pedidos.length&&!error?<p>No encontramos pedidos confirmados.</p>:null}
 {[...pedidos].sort((a,b)=>b.fecha.localeCompare(a.fecha)).map(p=>{const paso=etapas.indexOf(p.estado);return <article key={p.id} className="bg-white rounded-2xl p-5 shadow-sm space-y-4">
 <div className="flex justify-between gap-2 flex-wrap"><strong>{p.cerrado?'Atención finalizada':etiquetas[paso]||'Estado no disponible'}</strong><span className="text-emerald-700 font-bold">{soles(p.totalCentimos/100)}</span></div>
 <p className="text-xs text-stone-600 break-all">{p.codigo} · {new Date(p.fecha).toLocaleString('es-PE')}</p>
 <ol className="space-y-3" aria-label="Estado del pedido">{etiquetas.map((e,i)=><li key={e} aria-current={i===paso?'step':undefined} className={'flex items-center gap-3 '+(i<=paso?'text-emerald-800':'text-stone-500')}><span className={'w-8 h-8 rounded-full flex items-center justify-center '+(i<=paso?'bg-emerald-100':'bg-stone-100')}>{i<=paso?'✓':i+1}</span><span className={i===paso?'font-bold':''}>{e}</span></li>)}</ol>
 <div className="border-t border-stone-200 pt-3 space-y-2">{p.items.map((i,j)=><div key={j}><p>{i.cantidad} × {i.nombre}</p>{i.nota&&<p className="text-xs text-stone-600 break-words">{i.nota}</p>}</div>)}</div>
 <p className="text-xs text-stone-600">Pago simulado{p.metodo?' · '+p.metodo:''} · Sin cobro adicional</p>
 {p.comprobante&&<ComprobanteQR datos={{...p.comprobante,totalCentimos:p.totalCentimos,metodo:p.metodo,fecha:p.fecha}}/>}
 </article>;})}
 </section>;
}
const bebida=(categoria:string)=>/bebida|bar/i.test(categoria);
function Foto({producto,detalle=false}:{producto:Producto;detalle?:boolean}) {
 const [fallo,setFallo]=useState(false);
 return <div className={"signature-foto relative w-full bg-stone-200 overflow-hidden flex items-center justify-center "+(detalle?"signature-foto-detalle":"aspect-[4/3]")}>
 {producto.imagenUrl && !fallo ? <img src={producto.imagenUrl} alt={producto.nombre} loading={detalle?"eager":"lazy"} referrerPolicy="no-referrer" onError={()=>setFallo(true)} decoding="async" className="w-full h-full object-cover"/> : <IlustracionPlato categoria={producto.categoria}/>}
 {producto.imagenUrl.startsWith("/productos/")&&!fallo&&<span className="absolute bottom-1 right-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] text-white">Imagen referencial</span>}
 </div>;
}

function Destacados({productos,abrir}:{productos:Producto[];abrir:(id:string)=>void}){
 const [indice,setIndice]=useState(0);
 const vistos=new Set<string>();
 const prioridades=['Ramen','Sushi & Makis','Tiraditos','Fondos','Pokes'];
 const elegibles=productos.filter(p=>p.disponible&&p.imagenUrl);
 const platos=[...prioridades.flatMap(cat=>elegibles.filter(p=>p.categoria===cat).slice(0,1)),...elegibles].filter(p=>{if(vistos.has(p.categoria))return false;vistos.add(p.categoria);return true;}).slice(0,5);
 const total=platos.length;
 const plato=platos[indice%Math.max(1,total)];
 return <section aria-label="Especialidades destacadas" className="signature-hero relative overflow-hidden bg-[#131714] text-[#f4f0e7] mb-8">
 <div className="grid md:grid-cols-2">
 <div className="p-6 sm:p-10 flex flex-col justify-center items-start gap-3">
 <p className="text-[#c3a46a] text-xs tracking-[0.25em]">黒風 / Especialidades</p>
 <h1 className="kuro-editorial text-3xl sm:text-5xl !text-[#f4f0e7]">{plato?.nombre||'Descubre los sabores de Japón'}</h1>
 <p className="text-[#c3a46a]">{plato?soles(plato.precio):'Explora nuestras especialidades'}</p>
 {plato&&<button onClick={()=>abrir(plato.id)} className="signature-hero-link">Ver especialidad <ArrowUpRight size={17}/></button>}
 </div>
 {plato&&<Foto key={plato.id+plato.imagenUrl} producto={plato}/>}
 </div>
 {total>1&&<div className="flex items-center justify-center gap-3 p-3" aria-label="Controles del carrusel">
 <button aria-label="Anterior" onClick={()=>setIndice(i=>(i-1+total)%total)} className="!bg-stone-700 !text-white rounded-full px-3 py-2">‹</button>
 {platos.map((p,i)=><button key={p.id} aria-label={'Mostrar '+p.nombre} aria-pressed={indice%total===i} onClick={()=>setIndice(i)} className={'!p-2 rounded-full '+(indice%total===i?'!bg-[#c3a46a]':'!bg-stone-600')}/>)}
 <button aria-label="Siguiente" onClick={()=>setIndice(i=>(i+1)%total)} className="!bg-stone-700 !text-white rounded-full px-3 py-2">›</button>
 </div>}
 </section>;
}

type Linea = {productoId:string; cantidad:number; nota:string; nombre?:string; precioInicial?:number};
const DURACION_CARRITO=4*60*60*1000;
function claveCarrito(qrId:string|undefined){return 'kurokaze:carrito:v1:'+encodeURIComponent(qrId||'');}
function recuperarCarrito(qrId:string|undefined):Linea[]{
 if(!qrId)return [];
 try{
  const raw=localStorage.getItem(claveCarrito(qrId));
  if(!raw)return [];
  const data=JSON.parse(raw);
  if(!data||!Number.isFinite(data.fecha)||data.fecha>Date.now()||Date.now()-data.fecha>=DURACION_CARRITO||!Array.isArray(data.lineas))return [];
  const lineas:Linea[]=[];
  const totales=new Map<string,number>();
  for(const l of data.lineas){
   if(!l||typeof l.productoId!=='string'||!/^[a-f0-9]{24}$/i.test(l.productoId)||!Number.isSafeInteger(l.cantidad)||l.cantidad<1||l.cantidad>99||typeof l.nota!=='string'||l.nota.length>250)continue;
   const id=l.productoId.toLowerCase(),nota=l.nota.trim();
   const total=(totales.get(id)||0)+l.cantidad;
   if(total>99)continue;
   totales.set(id,total);
   const anterior=lineas.find(x=>x.productoId===id&&x.nota===nota);
   if(anterior)anterior.cantidad+=l.cantidad;
   else lineas.push({productoId:id,cantidad:l.cantidad,nota,nombre:typeof l.nombre==='string'?l.nombre.slice(0,250):undefined,precioInicial:typeof l.precioInicial==='number'&&Number.isFinite(l.precioInicial)&&l.precioInicial>=0?l.precioInicial:undefined});
  }
  return lineas;
 }catch{return [];}
}

export function CartaClienteView(){
 const {qrId}=useParams();
 return <CartaMesa key={qrId||''} qrId={qrId}/>;
}
function CartaMesa({qrId}:{qrId:string|undefined}){
 const [carrito,setCarrito]=useState<Linea[]>(()=>recuperarCarrito(qrId));
 const [falloGuardado,setFalloGuardado]=useState(false);
 useEffect(()=>{
  if(!qrId)return;
  try{
   const key=claveCarrito(qrId);
   if(!carrito.length)localStorage.removeItem(key);
   else {
    const lineas=JSON.stringify(carrito);
    const raw=localStorage.getItem(key);
    let anterior;
    try{anterior=raw?JSON.parse(raw):null;}catch{anterior=null;}
    if(!anterior||JSON.stringify(anterior.lineas)!==lineas)localStorage.setItem(key,JSON.stringify({fecha:Date.now(),lineas:carrito}));
   }
  }catch{
   // Defer the notification to avoid a synchronous state update inside the effect.
   const timer=window.setTimeout(()=>setFalloGuardado(true),0);
   return ()=>window.clearTimeout(timer);
  }
 },[qrId,carrito]);
 const [pagoPendiente,setPagoPendiente]=useState(()=>{try{return !!localStorage.getItem('kurokaze:checkout:v1:'+qrId);}catch{return false;}});
 const [enviando,setEnviando]=useState(false);
 const [verPago,setVerPago]=useState(false);
 const [simulacion,setSimulacion]=useState<{metodo:MetodoPago|null;totalCentimos:number;venceEn:number}|null>(null);
 const [restante,setRestante]=useState(0);
 useEffect(()=>{
  if(!simulacion)return;
  const actualizar=()=>setRestante(Math.max(0,Math.ceil((simulacion.venceEn-Date.now())/1000)));
  actualizar();const timer=window.setInterval(actualizar,250);
  return ()=>window.clearInterval(timer);
 },[simulacion]);
 const [metodo,setMetodo]=useState<MetodoPago>('Yape');
 const [comprobante,setComprobante]=useState({tipo:'SIMPLE',documento:'',nombre:'',direccion:'',correo:'',celular:''});
 const bloqueo=useRef(false);
 const [cantidad,setCantidad]=useState(1);
 const [nota,setNota]=useState('');
 const [aviso,setAviso]=useState('');
 const [toast,setToast]=useState<{nombre:string;cantidad:number}|null>(null);
 const toastTimer=useRef<number|undefined>(undefined);
 useEffect(()=>()=>window.clearTimeout(toastTimer.current),[]);
 const [verOrden,setVerOrden]=useState(false);
 const [verSeguimiento,setVerSeguimiento]=useState(false);
 const [clavesSeguimiento,setClavesSeguimiento]=useState(()=>recuperarClaves(qrId));
 const [edicion,setEdicion]=useState<number|null>(null);
 const [notaEdicion,setNotaEdicion]=useState('');
 const [categoria,setCategoria]=useState<string|null>(null);
 const [busqueda,setBusqueda]=useState('');
 const [detalle,setDetalle]=useState<string|null>(null);
 const [revision,setRevision]=useState(0);
 const [estado,setEstado]=useState<{clave:string; carta?:Carta; error?:string}>({clave:''});
 const clave=qrId+':'+revision;
 useEffect(()=>{
  const controller=new AbortController();
  let timer:number|undefined;
  async function cargar(){
   try{
    const respuesta=await fetch(API+'/publico/carta/'+encodeURIComponent(qrId||''),{signal:controller.signal,cache:'no-store'});
    if(!respuesta.ok)throw new Error(respuesta.status===404?'Este QR no corresponde a una mesa activa. Solicita ayuda a nuestro personal.':'No pudimos consultar la carta. Intenta nuevamente.');
    const carta:Carta=await respuesta.json();
    if(!controller.signal.aborted)setEstado({clave,carta});
   }catch(e){if(!controller.signal.aborted)setEstado(prev=>({clave,carta:prev.clave===clave?prev.carta:undefined,error:e instanceof TypeError?'No se pudo conectar con el servidor. Comprueba tu conexión.':e instanceof Error?e.message:'No se pudo conectar'}));}
   finally{if(!controller.signal.aborted)timer=window.setTimeout(()=>void cargar(),15000);}
  }
  void cargar();return ()=>{controller.abort();window.clearTimeout(timer);};
 },[qrId,clave]);
 const carta=estado.clave===clave?estado.carta:undefined;
 const error=estado.clave===clave?estado.error:undefined;
 const itemsValidacion=JSON.stringify(carrito.map(l=>({productoId:l.productoId,cantidad:l.cantidad})));
 const [validacion,setValidacion]=useState<{clave:string;conflictos:string[];error?:boolean}>({clave:'',conflictos:[]});
 const claveValidacion=qrId+':'+itemsValidacion;
 useEffect(()=>{
  if(!carta||error||itemsValidacion==='[]')return;
  const controller=new AbortController();
  const timer=window.setTimeout(async()=>{
   try{
    const respuesta=await fetch(API+'/publico/carta/'+encodeURIComponent(qrId||'')+'/validar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:JSON.parse(itemsValidacion)}),signal:controller.signal,cache:'no-store'});
    if(!respuesta.ok)throw Error('Validación no disponible');
    const datos=await respuesta.json();
    if(!Array.isArray(datos.productosEnConflicto))throw Error('Respuesta inválida');
    if(!controller.signal.aborted)setValidacion({clave:claveValidacion,conflictos:datos.productosEnConflicto});
   }catch{if(!controller.signal.aborted)setValidacion({clave:claveValidacion,conflictos:[],error:true});}
  },300);
  return ()=>{window.clearTimeout(timer);controller.abort();};
 },[qrId,carta,error,itemsValidacion,claveValidacion]);
 const conflictos=validacion.clave===claveValidacion?validacion.conflictos:[];
 const productos=carta?.productos||[];
 const categorias=[...new Set(productos.map(p=>p.categoria))];
 const normalizar=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const filtrados=productos.filter(p=>(!categoria||categoria===p.categoria)&&normalizar(p.nombre+' '+p.descripcion+' '+p.categoria).includes(normalizar(busqueda.trim())));
 const elegido=productos.find(p=>p.id===detalle);
 const unidades=carrito.reduce((s,l)=>s+l.cantidad,0);
 const total=carrito.reduce((s,l)=>s+Math.round((productos.find(p=>p.id===l.productoId)?.precio||0)*100)*l.cantidad,0)/100;
 function acumuladas(id:string){return carrito.filter(l=>l.productoId===id).reduce((s,l)=>s+l.cantidad,0);}
 function limite(p:Producto){return p.disponible&&Number.isSafeInteger(p.limitePedido)?Math.max(0,Math.min(99,p.limitePedido)):0;}
 const restantes=elegido?Math.max(0,limite(elegido)-acumuladas(elegido.id)):0;
 function abrirProducto(id:string){setDetalle(id);setCantidad(1);setNota('');setAviso('');setVerOrden(false);window.scrollTo(0,0);}
 function agregar(p:Producto,n:number,comentario:string){
  if(pagoPendiente||bloqueo.current)return;
  if(error||!p.disponible||!Number.isInteger(n)||n<1||n>99)return;
  const limpia=comentario.trim().slice(0,250);
  const acumulado=carrito.filter(l=>l.productoId===p.id).reduce((s,l)=>s+l.cantidad,0);
  if(acumulado+n>limite(p)){setAviso('No puedes agregar más unidades de '+p.nombre+'.');return;}
  setCarrito(prev=>{
   if(prev.filter(l=>l.productoId===p.id).reduce((s,l)=>s+l.cantidad,0)+n>limite(p))return prev;
   const i=prev.findIndex(l=>l.productoId===p.id&&l.nota===limpia);
   return i<0?[...prev,{productoId:p.id,cantidad:n,nota:limpia,nombre:p.nombre,precioInicial:p.precio}]:prev.map((l,j)=>j===i?{...l,cantidad:l.cantidad+n,nombre:p.nombre,precioInicial:l.precioInicial??p.precio}:l);
  });
  setAviso('');
  setToast({nombre:p.nombre,cantidad:n});
  window.clearTimeout(toastTimer.current);
  toastTimer.current=window.setTimeout(()=>setToast(null),3500);
  setCantidad(1);setNota('');
 }
 function ajustar(i:number,delta:number){
  if(pagoPendiente||bloqueo.current)return;
  setCarrito(prev=>{
   const l=prev[i];if(!l||l.cantidad+delta<1)return prev;
   const p=productos.find(x=>x.id===l.productoId);
   if(delta>0&&(error||!p||prev.filter(x=>x.productoId===l.productoId).reduce((s,x)=>s+x.cantidad,0)+delta>limite(p)))return prev;
   return prev.map((x,j)=>j===i?{...x,cantidad:x.cantidad+delta}:x);
  });
 }
 function guardarNota(i:number){
  if(pagoPendiente||bloqueo.current)return;
  const limpia=notaEdicion.trim().slice(0,250);
  setCarrito(prev=>{
   const l=prev[i];if(!l)return prev;
   const otro=prev.findIndex((x,j)=>j!==i&&x.productoId===l.productoId&&x.nota===limpia);
   if(otro<0)return prev.map((x,j)=>j===i?{...x,nota:limpia}:x);
   return prev.map((x,j)=>j===otro?{...x,cantidad:x.cantidad+l.cantidad}:x).filter((_,j)=>j!==i);
  });
  setEdicion(null);setAviso('Comentario actualizado');
 }
 const impedimento=!!error||!carrito.length||conflictos.length>0||carrito.some(l=>{const p=productos.find(x=>x.id===l.productoId);return !p||acumuladas(l.productoId)>limite(p)||(l.precioInicial!==undefined&&l.precioInicial!==p.precio);});
 async function enviar(resultado?:'APROBADO'|'RECHAZADO'|'VENCIDO',silencioso=false){
  if(bloqueo.current||!qrId)return;
  const storageKey='kurokaze:checkout:v1:'+qrId;
  bloqueo.current=true;if(!silencioso)setEnviando(true);
  try{
   const pendiente=JSON.parse(localStorage.getItem(storageKey)||'null');
   if(!pendiente&&impedimento){setAviso('Revisa el carrito, los precios y la disponibilidad antes de pagar.');return;}
   const items=pendiente?.items||carrito.map(l=>({productoId:l.productoId,cantidad:l.cantidad,nota:l.nota,precioUnitario:productos.find(p=>p.id===l.productoId)!.precio}));
   const clave=pendiente?.clave||Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
   const metodoIntento=pendiente?pendiente.metodo:metodo;
   const datos=pendiente?pendiente.comprobante:comprobante;
   if(!pendiente&&((datos.tipo==='DNI'&&(!/^\d{8}$/.test(datos.documento)||!datos.nombre.trim()))||(datos.tipo==='FACTURA'&&(!/^\d{11}$/.test(datos.documento)||!datos.nombre.trim()||!datos.direccion.trim()))||(datos.correo&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.correo))||(datos.celular&&!/^9\d{8}$/.test(datos.celular)))){setAviso('Revisa los datos del comprobante y contacto.');return;}
   if(pendiente&&opcionesPago.some(o=>o.nombre===metodoIntento))setMetodo(metodoIntento);
   localStorage.setItem(storageKey,JSON.stringify({clave,items,metodo:metodoIntento,comprobante:datos}));setPagoPendiente(true);
   const base=API+'/publico/carta/'+encodeURIComponent(qrId)+'/checkout';
   const post=async(url:string,body:object)=>{
    const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
    const d=await r.json();
    if(!r.ok)throw Object.assign(Error(d.message||'No se pudo verificar el pago'),{status:r.status});
    return d;
   };
   let d;
   try { d=await post(base,{clave,items,metodo:metodoIntento,comprobante:datos}); } catch(e) {
    if(!pendiente&&[400,404,409].includes((e as {status?:number}).status||0)){localStorage.removeItem(storageKey);setPagoPendiente(false);}
    throw e;
   }
   if(d.estado==='PENDIENTE'){
    if(!resultado||d.metodo==='Efectivo'&&resultado==='APROBADO'){const ms=Math.max(0,Date.parse(d.venceEn)-Date.parse(d.servidorAhora));
     setRestante(Math.ceil(ms/1000));setSimulacion({metodo:d.metodo||null,totalCentimos:d.totalCentimos,venceEn:Date.now()+ms});setAviso('');return;}
    const aprobado=resultado==='APROBADO';
    try { d=await post(base+(aprobado?'/confirmar':'/fallido'),aprobado?{clave}:{clave,resultado}); } catch(e) {
     if((e as {status?:number}).status===409) d=await post(base+'/fallido',{clave,resultado:'RECHAZADO'});
     else throw e;
    }
   }
   if(d.estado==='CONFIRMADO'){
    setSimulacion(null);
    const claves=[...new Set([...recuperarClaves(qrId),clave as string])].slice(-30);
    localStorage.setItem(claveSeguimiento(qrId),JSON.stringify(claves));setClavesSeguimiento(claves);setVerSeguimiento(true);setVerPago(false);setVerOrden(false);window.scrollTo(0,0);
    localStorage.removeItem(claveCarrito(qrId));localStorage.removeItem(storageKey);setPagoPendiente(false);
    setComprobante({tipo:'SIMPLE',documento:'',nombre:'',direccion:'',correo:'',celular:''});setCarrito([]);setEdicion(null);setAviso('Pago de prueba confirmado. Tu pedido fue enviado a cocina.');
   }else if(['RECHAZADO','VENCIDO'].includes(d.estado)){
    setSimulacion(null);localStorage.removeItem(storageKey);setPagoPendiente(false);setAviso('Pago '+d.estado.toLowerCase()+'. Conservamos tu carrito.');
   }else throw Error('Resultado pendiente');
  }catch(e){setAviso((e instanceof Error?e.message:'No se pudo verificar el pago')+'. Reintenta para recuperar el mismo intento.');}
  finally{bloqueo.current=false;setEnviando(false);}
 }
 const enviarRef=useRef(enviar);
 useEffect(()=>{enviarRef.current=enviar;});
 useEffect(()=>{
  if(!qrId)return;
  const timer=window.setTimeout(()=>{
   try{
    const p=JSON.parse(localStorage.getItem('kurokaze:checkout:v1:'+qrId)||'null');
    if(p?.clave&&Array.isArray(p.items)){
     if(opcionesPago.some(o=>o.nombre===p.metodo))setMetodo(p.metodo);
     setVerOrden(true);setVerPago(true);void enviarRef.current();
    }
   }catch{setAviso('No se pudo recuperar el intento de pago guardado.');}
  },0);
  return ()=>window.clearTimeout(timer);
 },[qrId]);
 useEffect(()=>{
  if(simulacion?.metodo!=='Efectivo'||enviando)return;
  const timer=window.setInterval(()=>void enviarRef.current(undefined,true),5000);
  return ()=>window.clearInterval(timer);
 },[simulacion,enviando]);
 const vencimientoConsultado=useRef<number|null>(null);
 useEffect(()=>{
  if(!simulacion||restante!==0||enviando||vencimientoConsultado.current===simulacion.venceEn)return;
  vencimientoConsultado.current=simulacion.venceEn;
  void enviarRef.current();
 },[simulacion,restante,enviando]);
 function inicio(){setVerPago(false);setVerSeguimiento(false);setEdicion(null);setVerOrden(false);setAviso('');setCategoria(null);setBusqueda('');setDetalle(null);window.scrollTo(0,0);}
 function abrirCategoria(cat:string){setCategoria(cat);setBusqueda('');setDetalle(null);window.scrollTo(0,0);}
 return <main className="kuro-carta kuro-interactions min-h-screen w-full min-w-0 max-w-full [color-scheme:light] bg-[#f4f0e7] text-stone-900 [overflow-wrap:anywhere]">
 {toast&&!verOrden&&!verPago&&!enviando&&!verSeguimiento&&<div className="fixed bottom-4 inset-x-3 z-40 mx-auto max-w-sm rounded-2xl bg-[#131714] text-white p-4 shadow-xl text-left"><div role="status"><p className="font-bold text-emerald-300">✓ ¡Agregado al carrito!</p><p className="text-sm">{toast.nombre} × {toast.cantidad}</p></div><div className="flex flex-wrap items-center justify-between gap-2 mt-2"><button type="button" onClick={()=>{setToast(null);setVerSeguimiento(false);setVerOrden(true);setEdicion(null);window.scrollTo(0,0);}} className="!bg-[#c3a46a] !text-stone-900 rounded-lg px-3 py-2 text-sm font-bold">Ver mi pedido ({unidades})</button><button type="button" aria-label="Cerrar aviso" onClick={()=>setToast(null)} className="!bg-transparent !text-white px-2 py-1">✕</button></div></div>}
 {simulacion&&!enviando&&<div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-6"><section role="dialog" aria-modal="true" aria-labelledby="simulacion-titulo" className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#f4f0e7] p-5 sm:p-7 text-left space-y-5 shadow-xl">
  <div className="space-y-2"><p className="text-xs font-bold uppercase tracking-widest text-stone-600">Entorno de prueba</p><h2 id="simulacion-titulo" className="text-2xl font-bold !text-stone-900">Pago con {simulacion.metodo||'simulador'}</h2><p className="text-sm text-stone-600">No se realizará ningún cobro real.</p></div>
  <div className="rounded-xl bg-white p-5 space-y-3"><p className="text-sm text-stone-600">Importe validado por el servidor</p><p className="text-3xl font-bold">{soles(simulacion.totalCentimos/100)}</p><p className="text-sm text-stone-600">{simulacion.metodo==='Tarjeta'?'Tarjeta ficticia de prueba · •••• 0000':simulacion.metodo==='Efectivo'?'Solicita al cajero la confirmación del efectivo de prueba. Tu pedido se enviará a cocina únicamente después de confirmar.':'Simulación de billetera digital. No escanees ni transfieras dinero.'}</p></div>
  <div className="rounded-xl bg-white p-4 text-center space-y-2"><p className="text-sm text-stone-600">Tiempo restante</p><p className={'text-3xl font-bold tabular-nums '+(restante<60?'text-red-700':'text-stone-900')}>{String(Math.floor(restante/60)).padStart(2,'0')}:{String(restante%60).padStart(2,'0')}</p>{restante===0&&<p role="status" className="text-red-700 text-sm">El tiempo ha terminado. Consulta el estado para iniciar otro pago.</p>}</div>
  {aviso&&<p role="alert" className="rounded-xl bg-amber-100 p-3 text-sm">{aviso}</p>}
  <div className="grid gap-3">{simulacion.metodo==='Efectivo'?<p role="status" className="rounded-xl bg-amber-100 p-4 text-amber-900 font-medium">Esperando confirmación del cajero…</p>:<button autoFocus type="button" disabled={restante===0} onClick={()=>void enviar('APROBADO')} className="w-full !bg-[#131714] !text-[#c3a46a] rounded-xl px-4 py-4 font-bold">Simular pago aprobado</button>}<button type="button" onClick={()=>void enviar('RECHAZADO')} className="w-full !bg-white !text-red-700 border border-stone-300 rounded-xl px-4 py-3">{simulacion.metodo==='Efectivo'?'Cancelar solicitud':'Simular rechazo'}</button>{restante===0&&<button type="button" onClick={()=>void enviar()} className="w-full !bg-white !text-stone-900 border border-stone-300 rounded-xl px-4 py-3">Consultar estado del pago</button>}<button type="button" onClick={()=>void enviar()} className="w-full !bg-transparent !text-stone-700 px-4 py-3">Actualizar estado del pago</button></div>
 </section></div>}
 {enviando&&<div role="status" className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"><div className="bg-white rounded-xl p-6 text-stone-900">Verificando pago de prueba…</div></div>}
 {pagoPendiente&&!simulacion&&!enviando&&<section className="fixed inset-0 z-50 bg-[#f4f0e7] p-5 flex items-center justify-center"><div className="w-full max-w-md rounded-2xl bg-white p-6 space-y-4"><h2 className="text-xl font-bold !text-stone-900">Tienes un pago pendiente</h2><p>Recupera o cancela el intento antes de modificar tu carrito.</p>{aviso&&<p role="alert" className="text-amber-800">{aviso}</p>}<button onClick={()=>void enviar()} className="w-full rounded-xl !bg-[#131714] !text-[#c3a46a] p-3">Recuperar pago</button><button onClick={()=>void enviar('RECHAZADO')} className="w-full rounded-xl border p-3 !text-red-700">Cancelar intento</button></div></section>}
 <div inert={pagoPendiente||enviando||!!simulacion}>
 <header className="signature-header sticky top-0 z-20">
 <div className="signature-header-inner"><button type="button" onClick={inicio} aria-label="KUROKAZE - Volver al inicio de la carta" className="!bg-transparent !text-[#c3a46a] !border-0 !p-0 col-span-2 sm:col-auto text-center cursor-pointer hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"><span className="block text-xs tracking-[0.4em]">黒風</span><span className="font-japonesa block text-xl sm:text-3xl font-semibold tracking-wider">KUROKAZE</span></button>{qrId&&<button onClick={()=>{setVerPago(false);setVerSeguimiento(v=>!v);setVerOrden(false);window.scrollTo(0,0);}} className="!bg-stone-700 !text-[#c3a46a] rounded-xl px-4 py-2"><ReceiptText size={17}/> <span>Mis pedidos ({clavesSeguimiento.length})</span></button>}{carta&&<button onClick={()=>{setVerPago(false);setVerSeguimiento(false);setToast(null);setVerOrden(v=>!v);setEdicion(null);setAviso('');window.scrollTo(0,0);}} className="!bg-[#c3a46a] !text-stone-900 rounded-xl px-4 py-2 font-bold"><ShoppingBag size={17}/> <span>Mi orden ({unidades}) · {soles(total)}</span></button>}</div>
 </header>
 <div className="signature-content max-w-6xl w-full min-w-0 mx-auto px-4 sm:px-8 py-6">
 {verSeguimiento&&qrId?<Seguimiento qrId={qrId} claves={clavesSeguimiento} volver={()=>setVerSeguimiento(false)}/>:<>
 {!carta&&!error&&<p role="status" className="py-16 text-center">Cargando nuestra carta…</p>}
 {error&&!carta&&<section role="alert" className="bg-white rounded-2xl p-6 text-center max-w-lg mx-auto"><h1 className="text-xl font-bold !text-stone-900">Carta no disponible</h1><p className="my-4">{error}</p><button className="rounded-xl bg-stone-900 text-white px-5 py-3" onClick={()=>setRevision(v=>v+1)}>Reintentar</button></section>}
 {carta&&<>
 {error&&<p role="alert" className="mb-4 rounded-xl bg-amber-100 p-3 text-stone-900">No se pudo actualizar la carta. Los precios y el stock mostrados pueden estar desactualizados. {error} Reintentaremos automáticamente.</p>}
 <nav aria-label="Navegación de carta" className="flex flex-wrap items-center justify-between gap-3 mb-5">
 <button onClick={inicio} className="signature-back">Carta</button>
 <span className="signature-location"><MapPin size={15}/> Mesa {carta.mesa.codigo} · Piso {carta.mesa.piso}</span>
 </nav>
 {!elegido&&!verOrden&&!verPago&&<label className="signature-search"><Search size={19} aria-hidden="true"/><span className="sr-only">Buscar platos</span><input type="search" value={busqueda} onChange={e=>{setVerPago(false);setBusqueda(e.target.value);setCategoria(null);setDetalle(null);setVerOrden(false);setEdicion(null);setAviso('');}} placeholder="Busca un plato o bebida" className="w-full !bg-transparent !text-stone-900 px-2 py-3"/></label>}
 {falloGuardado&&<p role="status" className="mb-4 rounded-xl bg-amber-100 p-3 text-stone-900">No se pudo guardar el carrito en este navegador. Puedes seguir seleccionando productos, pero podrías perderlos al cerrar la página.</p>}
 {aviso&&<p role="status" className="mb-4 rounded-xl bg-[#e9dfcc] p-3 text-stone-900">{aviso}</p>}
 {verPago?<section className="signature-payment max-w-lg mx-auto space-y-5 text-left">
  <button type="button" onClick={()=>setVerPago(false)} className="!bg-stone-900 !text-white rounded-xl px-4 py-3">← Volver a mi orden</button>
  <div><p className="text-xs text-stone-600">Mi orden / Pago / Confirmación</p><h1 className="text-2xl font-bold !text-stone-900 mt-2">Método de pago</h1><p className="text-sm text-stone-600 mt-2">Elige cómo deseas pagar tu pedido.</p></div>
  <div className="rounded-2xl bg-white p-4 sm:p-5 space-y-3"><p className="text-sm text-stone-600">Mesa {carta.mesa.codigo} · {unidades} unidades</p><div className="border-t border-stone-200 pt-3 flex flex-wrap justify-between gap-2 font-bold text-xl"><span>Total estimado</span><span>{soles(total)}</span></div></div>
  <fieldset className="min-w-0 space-y-3"><legend className="sr-only">Selecciona tu método de pago</legend>
   {opcionesPago.map(p=><label key={p.nombre} className={'flex items-center gap-3 rounded-xl border-2 bg-white p-4 min-w-0 '+(metodo===p.nombre?'border-[#b99a50]':'border-stone-200')+' cursor-pointer'}>
    <span style={{backgroundColor:p.color}} className="shrink-0 w-11 h-11 rounded-lg flex items-center justify-center text-white font-bold">{p.sigla}</span>
    <span className="flex-1 min-w-0"><span className="block font-bold">{p.nombre}</span><span className="block text-sm text-stone-600">{p.descripcion}</span></span>
    <input type="radio" name="metodoPago" value={p.nombre} checked={metodo===p.nombre} onChange={()=>setMetodo(p.nombre)} className="!w-5 !h-5 shrink-0 accent-[#b99a50]"/>
   </label>)}
  </fieldset>
  <fieldset className="rounded-2xl bg-white p-4 space-y-3 min-w-0">
   <legend className="font-bold">Tipo de comprobante</legend>
   {([{tipo:'SIMPLE',label:'Boleta simple'},{tipo:'DNI',label:'Boleta con DNI'},{tipo:'FACTURA',label:'Factura'}]).map(o=><label key={o.tipo} className="flex items-center gap-3"><input type="radio" name="comprobante" checked={comprobante.tipo===o.tipo} onChange={()=>setComprobante(v=>({...v,tipo:o.tipo,documento:'',nombre:'',direccion:''}))} className="!w-5 !h-5 accent-[#b99a50]"/>{o.label}</label>)}
   {comprobante.tipo!=='SIMPLE'&&<>
    <label className="block text-sm">{comprobante.tipo==='DNI'?'DNI':'RUC'}<input inputMode="numeric" maxLength={comprobante.tipo==='DNI'?8:11} value={comprobante.documento} onChange={e=>setComprobante(v=>({...v,documento:e.target.value.replace(/\D/g,'')}))} className="block w-full border rounded-lg p-3 !bg-white !text-stone-900"/></label>
    <label className="block text-sm">{comprobante.tipo==='DNI'?'Nombre completo':'Razón social'}<input maxLength={200} value={comprobante.nombre} onChange={e=>setComprobante(v=>({...v,nombre:e.target.value}))} className="block w-full border rounded-lg p-3 !bg-white !text-stone-900"/></label>
    {comprobante.tipo==='FACTURA'&&<label className="block text-sm">Dirección fiscal<input maxLength={250} value={comprobante.direccion} onChange={e=>setComprobante(v=>({...v,direccion:e.target.value}))} className="block w-full border rounded-lg p-3 !bg-white !text-stone-900"/></label>}
   </>}
   <details className="border-t border-stone-200 pt-3 space-y-3"><summary className="cursor-pointer font-medium">Contacto (opcional)</summary>
    <label className="block text-sm">Correo electrónico<input type="email" maxLength={254} value={comprobante.correo} onChange={e=>setComprobante(v=>({...v,correo:e.target.value}))} className="block w-full border rounded-lg p-3 !bg-white !text-stone-900"/></label>
    <label className="block text-sm">Celular<input type="tel" maxLength={9} value={comprobante.celular} onChange={e=>setComprobante(v=>({...v,celular:e.target.value.replace(/\D/g,'')}))} className="block w-full border rounded-lg p-3 !bg-white !text-stone-900"/></label>
    <p className="text-xs text-stone-600">Datos opcionales. No se realiza envío automático. Usa datos ficticios en esta demostración.</p>
   </details>
  </fieldset>
  <p className="rounded-xl bg-[#e9dfcc] p-4 text-sm leading-relaxed">Pago de prueba. No se cobrará dinero real ni se solicitarán datos bancarios.</p>
  <button type="button" disabled={enviando} onClick={()=>void enviar()} className="w-full !bg-[#131714] !text-[#c3a46a] rounded-xl px-4 py-4 font-bold">Continuar con {metodo}</button>
 </section>:verOrden?<section className="signature-cart"><h1 className="text-2xl font-bold !text-stone-900 !mb-8">Mi orden</h1>
 {!carrito.length&&<p>Tu carrito está vacío.</p>}
 {carrito.map((l,i)=>{const p=productos.find(x=>x.id===l.productoId);const cambioPrecio=p&&l.precioInicial!==undefined&&Math.round(p.precio*100)!==Math.round(l.precioInicial*100);return <div key={l.productoId+'|'+l.nota} className="signature-cart-line border-b border-stone-200 py-6 grid gap-4 grid-cols-[80px_minmax(0,1fr)] sm:grid-cols-[112px_minmax(0,1fr)] text-left">
 <div className="w-full overflow-hidden">{p?<Foto key={p.imagenUrl} producto={p}/>:<div className="aspect-[4/3] bg-stone-100 flex items-center justify-center text-xs text-stone-600">No disponible</div>}</div>
 <div className="min-w-0 flex flex-col gap-4"><div className="flex flex-wrap justify-between gap-2"><p className="font-bold break-words">{p?.nombre||l.nombre||'Producto no disponible'}</p><strong>{p?soles(p.precio*l.cantidad):'—'}</strong></div>
 <div className="signature-cart-controls flex flex-wrap items-center gap-3"><button aria-label={'Disminuir '+(p?.nombre||'cantidad')} disabled={l.cantidad<=1} onClick={()=>ajustar(i,-1)} className="!bg-stone-100 !text-stone-900 rounded-lg px-4 py-2">−</button><strong>{l.cantidad}</strong><button aria-label={'Aumentar '+(p?.nombre||'cantidad')} disabled={!!error||!p||acumuladas(l.productoId)>=limite(p)} onClick={()=>ajustar(i,1)} className="!bg-stone-100 !text-stone-900 rounded-lg px-4 py-2">+</button><button onClick={()=>{setCarrito(prev=>prev.filter((_,j)=>j!==i));setEdicion(null);setAviso('Producto eliminado');}} className="!bg-stone-100 !text-red-700 rounded-lg px-3 py-2">Eliminar</button></div>
 {edicion===i?<div className="rounded-xl border border-stone-200 bg-[#f4f0e7] p-4 flex flex-col gap-3"><label className="block text-sm font-medium">{p&&bebida(p.categoria)?'Indicaciones para el servicio':'Comentario para cocina'}<textarea maxLength={250} value={notaEdicion} onChange={e=>setNotaEdicion(e.target.value)} className="block w-full !mt-2 rounded-lg border border-stone-300 !bg-white !text-stone-900 p-3" rows={3}/></label><div className="flex flex-wrap gap-2"><button onClick={()=>guardarNota(i)} className="!bg-stone-900 !text-white rounded-lg px-3 py-2">Guardar comentario</button><button onClick={()=>setEdicion(null)} className="!bg-stone-100 !text-stone-900 rounded-lg px-3 py-2">Cancelar</button></div></div>:<div className="signature-cart-note rounded-xl border border-stone-200 bg-[#f4f0e7] p-4 flex flex-col items-start gap-2"><p className="text-xs font-semibold uppercase tracking-wide text-stone-600">{p&&bebida(p.categoria)?'Indicaciones para el servicio':'Comentario para cocina'}</p><p className="break-words whitespace-pre-wrap text-sm w-full">{l.nota||'Sin comentario'}</p><button onClick={()=>{setEdicion(i);setNotaEdicion(l.nota);}} className="!bg-stone-100 !text-stone-900 rounded-lg px-3 py-2">Editar comentario</button></div>}
 {cambioPrecio&&p&&l.precioInicial!==undefined&&<div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col gap-2 text-amber-900"><p className="font-semibold">El precio de este producto ha cambiado.</p><p className="text-sm">Antes: <span className="line-through">{soles(l.precioInicial)}</span> · Ahora: <strong>{soles(p.precio)}</strong> por unidad.</p><button type="button" onClick={()=>setCarrito(prev=>prev.map(x=>x.productoId===l.productoId?{...x,precioInicial:p.precio}:x))} className="self-start !bg-amber-100 !text-amber-900 rounded-lg px-3 py-2 text-sm">Entendido</button></div>}
 {p?.disponible&&acumuladas(l.productoId)<=limite(p)&&conflictos.includes(l.productoId)&&<div role="status" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800 text-sm"><p className="font-semibold">Stock insuficiente para la selección conjunta.</p><p className="mt-2">Este producto puede compartir ingredientes con otros platos de tu carrito. Reduce cantidades o elimina algún producto.</p></div>}
 {(!p?.disponible||acumuladas(l.productoId)>limite(p))&&<p role="status" className="text-red-700">{!p?.disponible?'Producto no disponible actualmente. Puedes eliminarlo de tu carrito.':'Cantidad no disponible. Reduce las unidades o elimina el producto.'}</p>}
 </div></div>})}
 {carrito.length>0&&!error&&validacion.clave===claveValidacion&&validacion.error&&<p role="status" className="mt-4 rounded-xl bg-amber-100 p-4 text-amber-900">No se pudo comprobar el stock conjunto. Reintentaremos al actualizar la carta.</p>}
 <div className="pt-6 flex flex-col gap-5 items-stretch sm:items-end">{carrito.length>0&&<button onClick={()=>{if(window.confirm('¿Vaciar todo el carrito?')){setCarrito([]);setEdicion(null);setAviso('Carrito vacío');}}} className="!bg-stone-100 !text-red-700 rounded-lg px-4 py-2">Vaciar carrito</button>}
 <div className="w-full rounded-xl bg-[#f4f0e7] p-4 sm:p-5 flex flex-col gap-3 text-left"><p className="flex flex-wrap justify-between gap-2 text-xl font-bold"><span>Total estimado</span><span>{soles(total)}</span></p><p className="text-sm text-stone-600 leading-relaxed">Pago de prueba sin dinero real. El pedido confirmado se envía directamente a cocina. El carrito se guarda en este navegador durante cuatro horas desde el último cambio.</p>{carrito.length>0&&<button type="button" disabled={enviando} onClick={()=>{setToast(null);setAviso('');setVerPago(true);window.scrollTo(0,0);}} className="w-full !bg-[#131714] !text-[#c3a46a] rounded-xl px-4 py-3 font-bold disabled:opacity-50">{enviando?'Enviando…':'Pagar pedido (prueba)'}</button>}</div><button onClick={()=>{setVerOrden(false);setEdicion(null);}} className="!bg-stone-900 !text-white rounded-xl px-4 py-3">Seguir agregando productos</button></div></section>:elegido?<section>
 <button onClick={()=>setDetalle(null)} className="signature-back mb-5"><ArrowLeft size={17}/> {categoria||busqueda.trim()?'Volver a productos':'Volver al inicio'}</button>
 <div className="signature-detail">
 <Foto key={elegido.id+elegido.imagenUrl} producto={elegido} detalle/>
 <div className="signature-detail-copy min-w-0"><p className="signature-kicker">{elegido.categoria}</p><h1 className="signature-title">{elegido.nombre}</h1><p className="text-stone-700 whitespace-pre-line">{elegido.descripcion||'Consulta al personal para conocer más sobre este plato.'}</p>{bebida(elegido.categoria)&&elegido.nombre.includes('/')&&<p className="signature-choice-note">Las marcas son alternativas. Indica cuál prefieres en las instrucciones para el servicio.</p>}<p className="signature-price">{soles(elegido.precio)}</p><p className={"signature-status "+(elegido.disponible?"is-available":"")}>{elegido.disponible?'Disponible':'No disponible'}</p>{elegido.disponible&&<div className="signature-detail-form"><div className="signature-quantity"><span>Cantidad</span><button aria-label="Disminuir cantidad" disabled={cantidad<=1} onClick={()=>setCantidad(n=>Math.max(1,n-1))} className="signature-step">−</button><strong>{cantidad}</strong><button aria-label="Aumentar cantidad" disabled={cantidad>=restantes} onClick={()=>setCantidad(n=>Math.min(restantes,n+1))} className="signature-step">+</button></div><label className="block">{bebida(elegido.categoria)?'Indicaciones para el servicio (opcional)':'Comentario para cocina (opcional)'}<textarea value={nota} maxLength={250} onChange={e=>setNota(e.target.value)} placeholder={bebida(elegido.categoria)?(elegido.nombre.includes('/')?'Ej. Prefiero Asahi, bien fría':'Ej. Servir bien fría, sin hielo'):'Ej. Poco picante, sin cebolla'} className="block w-full mt-2 rounded-xl border border-stone-300 !bg-white !text-stone-900 p-3" rows={3}/></label>{restantes===0?<p role="status" className="text-amber-800">Ya alcanzaste el límite disponible de este producto.</p>:<p className="text-sm text-stone-600">Puedes agregar hasta {restantes} unidades más.</p>}<button disabled={!!error||cantidad>restantes} onClick={()=>agregar(elegido,cantidad,nota)} className="signature-add"><span><ShoppingBag size={18}/> Añadir a mi orden</span><strong>{soles(elegido.precio*cantidad)}</strong></button></div>}</div>
 </div></section>:!categoria&&!busqueda.trim()?<>
 <Destacados productos={productos} abrir={abrirProducto}/>
 <h2 className="text-2xl font-bold !text-stone-900 mb-5">Explora la carta</h2>
 <div className="signature-categories">
 {categorias.map(cat=>{const grupo=productos.filter(p=>p.categoria===cat);const foto=grupo.find(p=>p.disponible&&p.imagenUrl)||grupo.find(p=>p.imagenUrl)||grupo[0];return <button key={cat} onClick={()=>abrirCategoria(cat)} className="signature-category"><Foto key={foto.id+foto.imagenUrl} producto={foto}/><div className="p-3"><p className="font-bold break-words">{cat}</p><span className="signature-category-meta">{grupo.length} opciones <ArrowUpRight size={15}/></span></div></button>})}
 </div>{!categorias.length&&<p>No hay categorías disponibles.</p>}
 </>:<section>
 <button onClick={inicio} className="mb-4 rounded-xl bg-stone-900 text-white px-4 py-2">← Todas las categorías</button>
 <div className="signature-tabs">{categorias.map(cat=><button key={cat} onClick={()=>abrirCategoria(cat)} aria-pressed={cat===categoria} className={'signature-tab '+(cat===categoria?'is-active':'')}>{cat}</button>)}</div>
 <h2 className="text-2xl font-bold !text-stone-900 mb-4">{categoria||'Resultados de búsqueda'}</h2>
 {!filtrados.length&&<div role="status" className="rounded-xl bg-stone-100 p-5 text-center text-stone-700"><p className="font-semibold">No encontramos productos.</p><p className="text-sm mt-1">Prueba con otro nombre o explora todas las categorías.</p><button type="button" onClick={()=>{setBusqueda('');setCategoria(null);}} className="mt-3 rounded-lg px-4 py-2">Ver todas las categorías</button></div>}
 <div className={"signature-products "+(filtrados.length<=3?"signature-products-short":"")}>
 {filtrados.map(p=><button key={p.id} onClick={()=>abrirProducto(p.id)} className="signature-product"><Foto key={p.imagenUrl} producto={p}/><div className="signature-product-copy"><p className="font-bold break-words">{p.nombre}</p>{p.descripcion&&<p className="text-xs text-stone-600 line-clamp-2">{p.descripcion}</p>}<strong>{soles(p.precio)}</strong><span className={'text-xs rounded-full px-2 py-1 '+(p.disponible?'bg-emerald-100 text-emerald-900':'bg-stone-200 text-stone-700')}>{p.disponible?'Disponible':'No disponible'}</span><span className="signature-product-link">{p.disponible?'Ver plato':'Ver detalle'} <ArrowUpRight size={16}/></span></div></button>)}
 </div></section>}
 </>}
 </>}
 {qrId&&carta&&<KuroChat api={API} qrId={qrId} products={productos} inline={verOrden} hidden={!!error||pagoPendiente||enviando||!!simulacion||verPago||verSeguimiento} onSelect={id=>{setVerOrden(false);abrirProducto(id)}}/>}
 </div><footer className="signature-footer"><span lang="ja">ありがとうございます</span><span>Gracias por tu visita · KUROKAZE</span></footer>
 </div></main>;
}
