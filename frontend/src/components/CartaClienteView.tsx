import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';

type Producto = { id:string; nombre:string; precio:number; categoria:string; descripcion:string; imagenUrl:string; disponible:boolean };
type Carta = { mesa:{codigo:string;piso:number}; productos:Producto[] };
const API = (import.meta.env.VITE_API_URL || ('http://' + window.location.hostname + ':4000/api')).replace(/\/$/, '');
const soles = (n:number) => new Intl.NumberFormat('es-PE',{style:'currency',currency:'PEN'}).format(n);

function Foto({producto}:{producto:Producto}) {
 const [fallo,setFallo]=useState(false);
 return <div className="aspect-[4/3] bg-stone-200 overflow-hidden flex items-center justify-center">
 {producto.imagenUrl && !fallo ? <img src={producto.imagenUrl} alt={producto.nombre} loading="lazy" referrerPolicy="no-referrer" onError={()=>setFallo(true)} className="w-full h-full object-cover"/> : <span className="text-stone-500 text-sm tracking-widest">KUROKAZE</span>}
 </div>;
}

export function CartaClienteView(){
 const {qrId}=useParams();
 const [revision,setRevision]=useState(0);
 const [estado,setEstado]=useState<{clave:string; carta?:Carta; error?:string}>({clave:''});
 const clave=qrId+':'+revision;
 useEffect(()=>{
  const controller=new AbortController();
  async function cargar(){
   try{
    const respuesta=await fetch(API+'/publico/carta/'+encodeURIComponent(qrId||''),{signal:controller.signal,cache:'no-store'});
    if(!respuesta.ok)throw new Error(respuesta.status===404?'Este QR no corresponde a una mesa activa. Solicita ayuda a nuestro personal.':'No pudimos consultar la carta. Intenta nuevamente.');
    const carta:Carta=await respuesta.json();
    if(!controller.signal.aborted)setEstado({clave,carta});
   }catch(e){if(!controller.signal.aborted)setEstado({clave,error:e instanceof Error?e.message:'No se pudo conectar'});}
  }
  void cargar();return ()=>controller.abort();
 },[qrId,clave]);
 const carta=estado.clave===clave?estado.carta:undefined;
 const error=estado.clave===clave?estado.error:undefined;
 return <main className="min-h-screen bg-[#f7f1e6] text-stone-900">
 <header className="bg-[#211e19] text-[#e8c779] px-5 py-6 text-center">
 <p className="text-sm tracking-[0.4em]">黒風</p><p className="text-3xl font-bold tracking-[0.18em]">KUROKAZE</p><p className="text-xs tracking-widest mt-2">JAPANESE RESTAURANT &amp; BAR</p>
 </header>
 <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6">
 {!carta&&!error&&<p role="status" className="py-16 text-center">Cargando nuestra carta…</p>}
 {error&&<section role="alert" className="bg-white rounded-2xl p-6 text-center max-w-lg mx-auto"><h1 className="text-xl font-bold">Carta no disponible</h1><p className="my-4">{error}</p><button className="rounded-xl bg-stone-900 text-white px-5 py-3" onClick={()=>setRevision(v=>v+1)}>Reintentar</button></section>}
 {carta&&<>
 <nav aria-label="Navegación de carta" className="flex flex-wrap items-center justify-between gap-3 mb-5"><span className="rounded-full bg-[#e9dfcc] px-4 py-2 text-sm font-medium">Mesa {carta.mesa.codigo} · Piso {carta.mesa.piso}</span><a href="#carta" className="underline underline-offset-4">Ver carta</a></nav>
 <section className="rounded-2xl bg-[#30291f] text-[#f7f1e6] p-6 sm:p-10 mb-8"><p className="text-[#e8c779] text-xs tracking-widest">BIENVENIDO</p><h1 className="text-3xl sm:text-5xl font-bold mt-3">Descubre los sabores de Japón</h1><p className="mt-3 max-w-lg">Explora nuestras especialidades y disfruta tu visita a Kurokaze.</p><a href="#carta" className="inline-block mt-5 bg-[#e8c779] text-stone-900 font-semibold rounded-xl px-5 py-3">Explorar platos</a></section>
 <section id="carta" className="scroll-mt-4"><div className="flex flex-wrap justify-between items-center gap-2 mb-5"><h2 className="text-2xl font-bold">Nuestra carta</h2><span className="text-sm text-stone-600">{carta.productos.length} productos</span></div>
 {carta.productos.length===0&&<p>No hay productos disponibles para mostrar.</p>}
 <div className="grid grid-cols-1 min-[380px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
 {carta.productos.map(p=><article key={p.id} className="bg-white rounded-2xl overflow-hidden shadow-sm border border-stone-200 flex flex-col"><Foto key={p.imagenUrl} producto={p}/><div className="p-4 flex flex-col flex-1 gap-2"><p className="text-xs text-stone-600">{p.categoria}</p><h3 className="font-bold break-words">{p.nombre}</h3>{p.descripcion&&<p className="text-sm text-stone-600 break-words">{p.descripcion}</p>}<div className="mt-auto pt-2 flex flex-wrap items-center justify-between gap-2"><strong>{soles(p.precio)}</strong><span className={'text-xs rounded-full px-2 py-1 '+(p.disponible?'bg-emerald-100 text-emerald-900':'bg-stone-200 text-stone-700')}>{p.disponible?'Disponible':'No disponible'}</span></div></div></article>)}
 </div></section></>}
 </div><footer className="text-center text-sm text-stone-600 p-6">KUROKAZE · Gracias por tu visita</footer>
 </main>;
}
