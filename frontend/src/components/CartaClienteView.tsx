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
 const [categoria,setCategoria]=useState<string|null>(null);
 const [busqueda,setBusqueda]=useState('');
 const [detalle,setDetalle]=useState<string|null>(null);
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
   }catch(e){if(!controller.signal.aborted)setEstado({clave,error:e instanceof TypeError?'No se pudo conectar con el servidor. Comprueba tu conexión.':e instanceof Error?e.message:'No se pudo conectar'});}
  }
  void cargar();return ()=>controller.abort();
 },[qrId,clave]);
 const carta=estado.clave===clave?estado.carta:undefined;
 const error=estado.clave===clave?estado.error:undefined;
 const productos=carta?.productos||[];
 const categorias=[...new Set(productos.map(p=>p.categoria))];
 const normalizar=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const filtrados=productos.filter(p=>(!categoria||categoria===p.categoria)&&normalizar(p.nombre+' '+p.descripcion+' '+p.categoria).includes(normalizar(busqueda.trim())));
 const elegido=productos.find(p=>p.id===detalle);
 function inicio(){setCategoria(null);setBusqueda('');setDetalle(null);window.scrollTo(0,0);}
 function abrirCategoria(cat:string){setCategoria(cat);setBusqueda('');setDetalle(null);window.scrollTo(0,0);}
 return <main className="min-h-screen bg-[#f7f1e6] text-stone-900">
 <header className="bg-[#211e19] text-[#e8c779] px-5 py-6 text-center">
 <p className="text-sm tracking-[0.4em]">黒風</p><p className="text-3xl font-bold tracking-[0.18em]">KUROKAZE</p><p className="text-xs tracking-widest mt-2">JAPANESE RESTAURANT &amp; BAR</p>
 </header>
 <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6">
 {!carta&&!error&&<p role="status" className="py-16 text-center">Cargando nuestra carta…</p>}
 {error&&<section role="alert" className="bg-white rounded-2xl p-6 text-center max-w-lg mx-auto"><h1 className="text-xl font-bold !text-stone-900">Carta no disponible</h1><p className="my-4">{error}</p><button className="rounded-xl bg-stone-900 text-white px-5 py-3" onClick={()=>setRevision(v=>v+1)}>Reintentar</button></section>}
 {carta&&<>
 <nav aria-label="Navegación de carta" className="flex flex-wrap items-center justify-between gap-3 mb-5">
 <button onClick={inicio} className="rounded-xl bg-stone-900 text-white px-4 py-2">Inicio</button>
 <span className="rounded-full bg-[#e9dfcc] px-4 py-2 text-sm font-medium">Mesa {carta.mesa.codigo} · Piso {carta.mesa.piso}</span>
 </nav>
 <label className="block mb-5"><span className="sr-only">Buscar platos</span><input type="search" value={busqueda} onChange={e=>{setBusqueda(e.target.value);setCategoria(null);setDetalle(null);}} placeholder="¿Qué se te antoja?" className="w-full rounded-xl border border-stone-300 !bg-white !text-stone-900 px-4 py-3"/></label>
 {elegido?<section>
 <button onClick={()=>setDetalle(null)} className="mb-4 rounded-xl bg-stone-900 text-white px-4 py-2">← Volver a productos</button>
 <div className="grid md:grid-cols-2 gap-6 bg-white rounded-2xl overflow-hidden">
 <Foto key={elegido.id+elegido.imagenUrl} producto={elegido}/>
 <div className="p-6"><p className="text-stone-600">{elegido.categoria}</p><h1 className="text-3xl font-bold !text-stone-900 my-3">{elegido.nombre}</h1><p className="text-stone-700 whitespace-pre-line">{elegido.descripcion||'Consulta al personal para conocer más sobre este plato.'}</p><p className="text-2xl font-bold my-4">{soles(elegido.precio)}</p><p className="text-stone-700">{elegido.disponible?'Disponible':'No disponible'}</p></div>
 </div></section>:!categoria&&!busqueda.trim()?<>
 <section className="rounded-2xl bg-[#30291f] text-[#f7f1e6] p-6 sm:p-10 mb-8"><p className="text-[#e8c779] text-xs tracking-widest">BIENVENIDO</p><h1 className="text-3xl sm:text-5xl font-bold mt-3 !text-[#f7f1e6]">Descubre los sabores de Japón</h1><p className="mt-3">Elige una categoría y explora nuestra carta.</p></section>
 <h2 className="text-2xl font-bold !text-stone-900 mb-5">Empieza tu pedido aquí</h2>
 <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
 {categorias.map(cat=>{const grupo=productos.filter(p=>p.categoria===cat);const foto=grupo.find(p=>p.disponible&&p.imagenUrl)||grupo.find(p=>p.imagenUrl)||grupo[0];return <button key={cat} onClick={()=>abrirCategoria(cat)} className="!p-0 !bg-white !text-stone-900 rounded-2xl overflow-hidden border border-stone-200 shadow-sm text-center"><Foto key={foto.id+foto.imagenUrl} producto={foto}/><div className="p-3"><p className="font-bold break-words">{cat}</p><p className="text-xs text-stone-600">{grupo.length} productos</p></div></button>})}
 </div>{!categorias.length&&<p>No hay categorías disponibles.</p>}
 </>:<section>
 <button onClick={inicio} className="mb-4 rounded-xl bg-stone-900 text-white px-4 py-2">← Todas las categorías</button>
 <div className="flex flex-wrap gap-2 mb-5">{categorias.map(cat=><button key={cat} onClick={()=>abrirCategoria(cat)} className={'rounded-xl px-3 py-2 '+(cat===categoria?'!bg-stone-900 !text-white':'!bg-white !text-stone-900')}>{cat}</button>)}</div>
 <h2 className="text-2xl font-bold !text-stone-900 mb-4">{categoria||'Resultados de búsqueda'}</h2>
 {!filtrados.length&&<p>No encontramos productos.</p>}
 <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
 {filtrados.map(p=><button key={p.id} onClick={()=>{setDetalle(p.id);window.scrollTo(0,0);}} className="!p-0 !bg-white !text-stone-900 text-left rounded-2xl overflow-hidden border border-stone-200 shadow-sm flex flex-col"><Foto key={p.imagenUrl} producto={p}/><div className="p-3 flex flex-col flex-1 gap-2 w-full"><p className="font-bold break-words">{p.nombre}</p><strong>{soles(p.precio)}</strong><span className={'text-xs rounded-full px-2 py-1 '+(p.disponible?'bg-emerald-100 text-emerald-900':'bg-stone-200 text-stone-700')}>{p.disponible?'Disponible':'No disponible'}</span><span className="text-sm underline">Ver detalle</span></div></button>)}
 </div></section>}
 </>}
 </div><footer className="text-center text-sm text-stone-600 p-6">KUROKAZE · Gracias por tu visita</footer>
 </main>;
}
