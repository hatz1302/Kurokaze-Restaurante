import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { ImageOff, Plus, RefreshCw, Pencil } from 'lucide-react';
import { obtenerToken, limpiarSesion } from '../../utils/sesion';

import { RecetaModal } from './RecetaModal';

type Producto = { _id: string; nombre: string; precio: number; categoria: string; descripcion: string; imagenUrl: string; modoStock: string; stockPorciones: number; stockMinimo: number; activo: boolean; disponible: boolean };
type Opciones = { categorias: string[]; modosStock: string[] };
type Accion = { tipo: 'crear' } | { tipo: 'editar' | 'estado'; producto: Producto };
const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const SOCKET = import.meta.env.VITE_SOCKET_URL || 'http://localhost:4000';
const campo = 'w-full rounded-lg border border-white/15 bg-neutral-900 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-amber-400';
const boton = 'rounded-lg border border-white/15 px-3 h-10 text-sm flex items-center justify-center gap-2 disabled:opacity-50';
const dorado = boton + ' bg-[var(--kuro-gold)] text-neutral-950 font-semibold';
const modos: Record<string,string> = { SinControl: 'Sin control', Receta: 'Por receta', Unidades: 'Por unidades', Mixto: 'Mixto' };
const moneda = (v: number) => v.toLocaleString('es-PE', { style: 'currency', currency: 'PEN' });
function Foto({ url }: { url: string }) {
  const [fallo, setFallo] = useState(false);
  return url && !fallo ? <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={()=>setFallo(true)} className="w-full h-36 object-cover"/> : <div className="h-36 flex flex-col items-center justify-center gap-2 bg-neutral-800 text-neutral-400"><ImageOff size={28}/><span className="text-xs">Sin fotografía</span></div>;
}
function ProductoModal({ accion, opciones, cerrar, guardar }: { accion: Accion; opciones: Opciones; cerrar: ()=>void; guardar: (ruta:string, metodo:string, datos:object)=>Promise<void> }) {
  const p = accion.tipo === 'crear' ? null : accion.producto;
  const [nombre,setNombre] = useState(p?.nombre ?? '');
  const [precio,setPrecio] = useState(p ? String(p.precio) : '');
  const [categoria,setCategoria] = useState(p?.categoria ?? opciones.categorias[0] ?? '');
  const [descripcion,setDescripcion] = useState(p?.descripcion ?? '');
  const [imagenUrl,setImagenUrl] = useState(p?.imagenUrl ?? '');
  const [modoStock,setModoStock] = useState(p?.modoStock ?? 'Unidades');
  const [stockPorciones,setStockPorciones] = useState(String(p?.stockPorciones ?? 0));
  const [stockMinimo,setStockMinimo] = useState(String(p?.stockMinimo ?? 3));
  const [disponible,setDisponible] = useState(p?.disponible ?? true);
  const [ocupado,setOcupado] = useState(false);
  const [error,setError] = useState('');
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(()=>{const d=ref.current;d?.showModal();return()=>d?.close();},[]);
  async function enviar(e:FormEvent) {
    e.preventDefault(); if(ocupado)return;
    setOcupado(true);setError('');
    try {
      if(accion.tipo==='estado') await guardar('/productos/'+p?._id+'/estado','PATCH',{activo:!p?.activo});
      else await guardar(accion.tipo==='crear'?'/productos':'/productos/'+p?._id,accion.tipo==='crear'?'POST':'PATCH',{nombre,precio:Number(precio),categoria,descripcion,imagenUrl,modoStock,stockPorciones:Number(stockPorciones),stockMinimo:Number(stockMinimo),disponible});
      cerrar();
    } catch(e){setError(e instanceof Error?e.message:'Error al guardar');} finally{setOcupado(false);}
  }
  return <dialog ref={ref} aria-labelledby="producto-titulo" onCancel={e=>{e.preventDefault();if(!ocupado)cerrar();}} className="fixed inset-0 m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-white/15 bg-neutral-900 p-6 text-neutral-100 backdrop:bg-black/70">
    <h2 id="producto-titulo" className="text-xl font-semibold text-amber-200 !mb-5">{accion.tipo==='crear'?'Nuevo producto':accion.tipo==='editar'?'Editar producto':p?.activo?'Desactivar producto':'Reactivar producto'}</h2>
    <form onSubmit={enviar} className={accion.tipo==='estado'?'flex flex-col gap-6':'flex flex-col gap-3'}>
      {accion.tipo==='estado'?<div className="flex flex-col gap-3 text-center"><p className="!m-0 leading-relaxed">¿Confirmas {p?.activo?'desactivar':'reactivar'} <strong className="text-amber-200 break-words">{p?.nombre}</strong>?</p><p className="!m-0 text-sm text-neutral-400 leading-relaxed">Su historial se conservará.</p></div>:<>
        <label className="block text-sm">Nombre<input required maxLength={120} className={campo} value={nombre} onChange={e=>setNombre(e.target.value)}/></label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block text-sm">Precio (S/)<span className="relative block"><input required type="number" min="0" max="100000" step="0.01" className={campo+' !pr-10 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none'} value={precio} onChange={e=>setPrecio(e.target.value)} onKeyDown={e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();setPrecio(v=>(Math.max(0,Math.min(10000000,Math.round((Number(v)||0)*100)+(e.key==='ArrowUp'?100:-100)))/100).toFixed(2));}}}/><span className="absolute right-2 top-1/2 -translate-y-1/2 flex flex-col"><button type="button" aria-label="Aumentar precio un sol" className="!p-0 !px-2 !bg-transparent !text-neutral-300 leading-none" onClick={()=>setPrecio(v=>(Math.min(10000000,Math.round((Number(v)||0)*100)+100)/100).toFixed(2))}>▴</button><button type="button" aria-label="Disminuir precio un sol" className="!p-0 !px-2 !bg-transparent !text-neutral-300 leading-none" onClick={()=>setPrecio(v=>(Math.max(0,Math.round((Number(v)||0)*100)-100)/100).toFixed(2))}>▾</button></span></span></label>
          <label className="block text-sm">Categoría<select required className={campo} value={categoria} onChange={e=>setCategoria(e.target.value)}>{opciones.categorias.map(c=><option key={c}>{c}</option>)}</select></label>
        </div>
        <label className="block text-sm">Descripción<textarea maxLength={1000} rows={3} className={campo} value={descripcion} onChange={e=>setDescripcion(e.target.value)}/></label>
        <label className="block text-sm">URL de fotografía<input type="url" maxLength={2048} className={campo} value={imagenUrl} onChange={e=>setImagenUrl(e.target.value)} placeholder="https://..."/></label>
        {imagenUrl && /^https?:\/\//i.test(imagenUrl) && <div className="overflow-hidden rounded-lg"><Foto key={imagenUrl} url={imagenUrl}/></div>}
        <label className="block text-sm">Modo de stock<select className={campo} value={modoStock} onChange={e=>setModoStock(e.target.value)}>{opciones.modosStock.map(m=><option key={m} value={m}>{modos[m]||m}</option>)}</select></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">Porciones registradas<input required type="number" min="0" step="1" className={campo} value={stockPorciones} onChange={e=>setStockPorciones(e.target.value)}/></label>
          <label className="block text-sm">Stock mínimo<input required type="number" min="0" step="1" className={campo} value={stockMinimo} onChange={e=>setStockMinimo(e.target.value)}/></label>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={disponible} onChange={e=>setDisponible(e.target.checked)}/> Disponibilidad manual habilitada</label>
        <p className="text-xs text-neutral-400">El stock se descuenta al confirmar pedidos. En modo Unidades o Mixto, registra las porciones disponibles; en Receta o Mixto, configura los ingredientes.</p>
      </>}
      {error&&<p role="alert" className="text-rose-300 text-sm">{error}</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><button type="button" disabled={ocupado} className={boton} onClick={cerrar}>Cancelar</button><button disabled={ocupado} className={dorado}>{ocupado?'Guardando...':'Confirmar'}</button></div>
    </form>
  </dialog>;
}
export function ProductosView() {
  const token=obtenerToken();
  const navigate=useNavigate();
  const [productos,setProductos]=useState<Producto[]>([]);
  const [opciones,setOpciones]=useState<Opciones>({categorias:[],modosStock:[]});
  const [busqueda,setBusqueda]=useState('');
  const [categoria,setCategoria]=useState('');
  const [estado,setEstado]=useState('');
  const [revision,setRevision]=useState(0);
  const [cargando,setCargando]=useState(true);
  const [error,setError]=useState('');
  const [aviso,setAviso]=useState('');
  const [accion,setAccion]=useState<Accion|null>(null);
  const [pagina,setPagina]=useState(1);
  const [receta,setReceta]=useState<Producto|null>(null);
  useEffect(()=>{
    const controller=new AbortController();
    async function cargar(){
      try{
        const respuestas=await Promise.all(['/productos/admin','/productos/opciones'].map(r=>fetch(API+r,{headers:{Authorization:'Bearer '+token},signal:controller.signal})));
        if(controller.signal.aborted)return;
        if(respuestas.some(r=>r.status===401)){limpiarSesion();navigate('/login',{replace:true});return;}
        if(respuestas.some(r=>!r.ok))throw new Error('No se pudo consultar productos');
        const [lista,opts]=await Promise.all(respuestas.map(r=>r.json()));
        if(!controller.signal.aborted){setProductos(lista);setOpciones(opts);setError('');}
      }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Error de conexión');}
      finally{if(!controller.signal.aborted)setCargando(false);}
    }
    void cargar();return()=>controller.abort();
  },[token,navigate,revision]);
  useEffect(()=>{
    if(!token)return;
    const socket=io(SOCKET,{auth:{token}});
    const actualizar=()=>setRevision(v=>v+1);
    socket.on('connect',actualizar);socket.on('producto:actualizado',actualizar);socket.on('stock:actualizado',actualizar);
    return()=>{socket.removeAllListeners();socket.disconnect();};
  },[token]);
  async function guardar(ruta:string,metodo:string,datos:object){
    const res=await fetch(API+ruta,{method:metodo,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(datos)});
    if(res.status===401){limpiarSesion();navigate('/login',{replace:true});throw new Error('Sesión vencida');}
    const data=await res.json();if(!res.ok)throw new Error(data.message||'Error al guardar');
    setAviso('Producto actualizado correctamente.');setRevision(v=>v+1);
  }
  const visibles=productos.filter(p=>(!categoria||p.categoria===categoria)&&(!estado||(estado==='inactivo'?!p.activo:estado==='disponible'?p.activo&&p.disponible:p.activo&&!p.disponible))&&p.nombre.toLowerCase().includes(busqueda.trim().toLowerCase()));
  const totalPaginas=Math.max(1,Math.ceil(visibles.length/12));
  const actual=Math.min(pagina,totalPaginas);
  const conteos=[['Productos',productos.length],['Activos',productos.filter(p=>p.activo).length],['Habilitados manualmente',productos.filter(p=>p.activo&&p.disponible).length],['Inactivos',productos.filter(p=>!p.activo).length]] as const;
  return <>
    <header className="flex flex-wrap items-center justify-between gap-4 mb-6"><div><p className="text-xs font-medium text-[var(--kuro-gold)]">Administración de la carta</p><h1 className="text-2xl sm:text-3xl font-semibold mt-2">Productos</h1><p className="text-sm text-neutral-400 mt-2">Gestiona platos, precios y disponibilidad.</p></div><div className="flex flex-wrap gap-2"><Link to="/cocina/stock" className={boton}>Stock de platos</Link><button type="button" className={dorado} disabled={!opciones.categorias.length||!!error} onClick={()=>{setAviso('');setAccion({tipo:'crear'});}}><Plus size={17}/> Nuevo producto</button><button type="button" className={boton} onClick={()=>{setCargando(true);setRevision(v=>v+1);}} disabled={cargando}><RefreshCw size={16}/> Actualizar</button></div></header>
    {aviso&&<p role="status" className="text-emerald-300 text-sm mb-4">{aviso}</p>}
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-6">{conteos.map(([n,v])=><div key={n} className="rounded-xl border border-white/10 bg-neutral-900 p-4"><p className="text-2xl text-amber-200 font-semibold">{cargando||error?'—':v}</p><p className="text-sm text-neutral-400">{n}</p></div>)}</div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
      <input aria-label="Buscar producto" placeholder="Buscar producto..." className={campo} value={busqueda} onChange={e=>{setBusqueda(e.target.value);setPagina(1);}}/>
      <select aria-label="Categoría" className={campo} value={categoria} onChange={e=>{setCategoria(e.target.value);setPagina(1);}}><option value="">Todas las categorías</option>{opciones.categorias.map(c=><option key={c}>{c}</option>)}</select>
      <select aria-label="Estado" className={campo} value={estado} onChange={e=>{setEstado(e.target.value);setPagina(1);}}><option value="">Todos los estados</option><option value="disponible">Habilitados manualmente</option><option value="noDisponible">No disponibles manualmente</option><option value="inactivo">Inactivos</option></select>
    </div>
    {error?<p role="alert" className="text-rose-300">{error}</p>:cargando?<p>Cargando productos...</p>:<>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">{visibles.slice((actual-1)*12,actual*12).map(p=><article key={p._id} className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-neutral-900"><Foto key={p.imagenUrl} url={p.imagenUrl}/><div className="flex flex-col flex-1 p-4 gap-2"><h2 className="font-semibold text-amber-200 break-words">{p.nombre}</h2><p className="text-xs text-neutral-400">{p.categoria} · {modos[p.modoStock]||'Sin control'}</p><p className="text-xl font-semibold">{moneda(p.precio)}</p><p className={'text-xs '+(!p.activo||!p.disponible?'text-rose-300':'text-emerald-300')}>{!p.activo?'Inactivo':p.disponible?'Habilitado manualmente':'No disponible manualmente'}</p><p className="text-xs text-neutral-400">{['Unidades','Mixto'].includes(p.modoStock)?'Porciones registradas: '+p.stockPorciones:'Stock: '+(p.modoStock==='Receta'?'consultar receta':'sin control')}</p><div className="grid gap-2 mt-auto pt-3"><button type="button" className={boton+' w-full'} onClick={()=>{setAviso('');setAccion({tipo:'editar',producto:p});}}><Pencil size={15}/> Editar</button><button type="button" className={boton+' w-full text-amber-300'} onClick={()=>setReceta(p)}>Ver receta</button><button type="button" className={boton+' w-full '+(p.activo?'text-rose-300':'text-emerald-300')} onClick={()=>{setAviso('');setAccion({tipo:'estado',producto:p});}}>{p.activo?'Desactivar':'Reactivar'}</button></div></div></article>)}</div>
      {!visibles.length&&<p className="text-neutral-400">No se encontraron productos.</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 mt-5"><p className="text-sm text-neutral-400">{visibles.length} de {productos.length} productos · Página {actual} de {totalPaginas}</p><div className="flex gap-2"><button type="button" className={boton} disabled={actual===1} onClick={()=>setPagina(actual-1)}>Anterior</button><button type="button" className={boton} disabled={actual===totalPaginas} onClick={()=>setPagina(actual+1)}>Siguiente</button></div></div>
    </>}
    {receta&&<RecetaModal producto={receta} cerrar={()=>setReceta(null)} actualizar={()=>{setAviso('Receta guardada correctamente.');setRevision(v=>v+1);}}/>}
    {accion&&<ProductoModal accion={accion} opciones={opciones} cerrar={()=>setAccion(null)} guardar={guardar}/>}
  </>;
}
