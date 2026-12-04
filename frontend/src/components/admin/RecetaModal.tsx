import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { obtenerToken, limpiarSesion } from '../../utils/sesion';
type Insumo={_id:string;nombre:string;unidad:string;stockActual:number;costoUnitario:number|null;activo:boolean};
type Fila={ingrediente:string;cantidad:string};
const API=import.meta.env.VITE_API_URL||'http://localhost:4000/api';
const campo='w-full rounded-lg border border-white/15 bg-neutral-900 px-3 py-2 text-sm text-neutral-100';
const boton='h-10 rounded-lg border border-white/15 px-3 text-sm disabled:opacity-40';
const dinero=(v:number|null)=>v===null?'Pendiente':'S/ '+v.toFixed(2);
export function RecetaModal({producto,cerrar,actualizar}:{producto:{_id:string;nombre:string;precio:number};cerrar:()=>void;actualizar:()=>void}){
 const token=obtenerToken();const navigate=useNavigate();const ref=useRef<HTMLDialogElement>(null);
 const [insumos,setInsumos]=useState<Insumo[]>([]);const [filas,setFilas]=useState<Fila[]>([]);const [error,setError]=useState('');const [cargando,setCargando]=useState(true);const [ocupado,setOcupado]=useState(false);const [falloCarga,setFalloCarga]=useState(false);
 const ruta='/productos/'+producto._id+'/receta';
 useEffect(()=>{const d=ref.current;d?.showModal();return()=>d?.close();},[]);
 useEffect(()=>{
 const controller=new AbortController();
 async function cargar(){try{
 const respuestas=await Promise.all(['/ingredientes',ruta].map(r=>fetch(API+r,{headers:{Authorization:'Bearer '+token},signal:controller.signal})));
 if(controller.signal.aborted)return;
 if(respuestas.some(r=>r.status===401)){limpiarSesion();navigate('/login',{replace:true});return;}
 if(respuestas.some(r=>!r.ok))throw Error('No se pudo cargar la receta');
 const [lista,receta]=await Promise.all(respuestas.map(r=>r.json()));
 if(!controller.signal.aborted){setInsumos(lista);setFilas(receta.ingredientes.map((d:{ingrediente:string;cantidad:number})=>({ingrediente:d.ingrediente,cantidad:String(d.cantidad)})));}
 }catch(e){if(!controller.signal.aborted){setError(e instanceof Error?e.message:'Error de conexión');setFalloCarga(true);}}finally{if(!controller.signal.aborted)setCargando(false);}}
 void cargar();return()=>controller.abort();
 },[ruta,token,navigate]);
 const detalles=filas.map(f=>{const i=insumos.find(x=>x._id===f.ingrediente);const n=Number(f.cantidad);return {i,n,costo:i?.costoUnitario==null?null:i.costoUnitario*n,porciones:i?.activo&&n>0?Math.floor(i.stockActual/n):0};});
 const valido=filas.length>0&&detalles.every(d=>d.i?.activo&&Number.isSafeInteger(d.n)&&d.n>0)&&new Set(filas.map(f=>f.ingrediente)).size===filas.length;
 const costo=valido&&detalles.every(d=>d.costo!==null)?detalles.reduce((s,d)=>s+(d.costo??0),0):null;
 const porciones=valido?Math.min(...detalles.map(d=>d.porciones)):null;
 function cambiar(index:number,datos:Partial<Fila>){setFilas(v=>v.map((f,j)=>j===index?{...f,...datos}:f));}
 async function guardar(e:FormEvent){e.preventDefault();if(!valido||ocupado)return;setOcupado(true);setError('');
 try{const res=await fetch(API+ruta,{method:'PUT',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({ingredientes:filas.map(f=>({ingrediente:f.ingrediente,cantidad:Number(f.cantidad)}))})});
 if(res.status===401){limpiarSesion();navigate('/login',{replace:true});return;}
 const data=await res.json();if(!res.ok)throw Error(data.message||'No se pudo guardar');actualizar();cerrar();
 }catch(e){setError(e instanceof Error?e.message:'Error de conexión');}finally{setOcupado(false);}}
 return <dialog ref={ref} aria-labelledby="receta-titulo" onCancel={e=>{e.preventDefault();if(!ocupado)cerrar();}} className="fixed inset-0 m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-2xl border border-white/15 bg-neutral-900 p-6 text-neutral-100 backdrop:bg-black/70">
 <h2 id="receta-titulo" className="text-xl font-semibold text-amber-200">Receta · {producto.nombre}</h2><p className="text-sm text-neutral-400 mb-4">Cantidades necesarias para una porción.</p>
 {cargando?<p>Cargando receta...</p>:<form onSubmit={guardar} className="space-y-4">
 {filas.map((f,j)=><div key={j} className="grid grid-cols-1 sm:grid-cols-[2fr_1fr_auto] gap-2 rounded-lg border border-white/10 p-3">
 <label className="text-sm">Ingrediente<select required disabled={ocupado} className={campo} value={f.ingrediente} onChange={e=>cambiar(j,{ingrediente:e.target.value})}><option value="">Seleccionar</option>{insumos.filter(i=>i.activo||i._id===f.ingrediente).map(i=><option key={i._id} value={i._id} disabled={filas.some((x,k)=>k!==j&&x.ingrediente===i._id)}>{i.nombre}</option>)}</select></label>
 <label className="text-sm">Cantidad ({detalles[j].i?.unidad||'base'})<input required disabled={ocupado} type="number" min="1" step="1" className={campo} value={f.cantidad} onChange={e=>cambiar(j,{cantidad:e.target.value})}/></label>
 <button type="button" disabled={ocupado} className={boton+' self-end text-rose-300'} onClick={()=>setFilas(v=>v.filter((_,k)=>k!==j))}>Quitar</button>
 <p className="text-xs text-neutral-400 sm:col-span-3">Costo: {dinero(detalles[j].costo)} · Stock: {detalles[j].i?.stockActual??'—'} {detalles[j].i?.unidad} · Porciones: {detalles[j].porciones}</p>
 </div>)}
 <button type="button" disabled={ocupado||falloCarga||filas.length>=100} className={boton+' w-full text-amber-300'} onClick={()=>setFilas(v=>[...v,{ingrediente:'',cantidad:'1'}])}>+ Agregar ingrediente</button>
 <div className="grid grid-cols-2 gap-3">{[['Precio de venta',dinero(producto.precio)],['Costo de ingredientes',dinero(costo)],['Margen sobre ingredientes',dinero(costo===null?null:producto.precio-costo)],['Porciones teóricas',porciones??'—']].map(([n,v])=><div key={n} className="rounded-lg bg-neutral-800 p-3"><p className="text-xs text-neutral-400">{n}</p><p className="text-lg text-amber-200">{v}</p></div>)}</div>
 {porciones!==null&&<p className="text-sm">Limitantes: {detalles.filter(d=>d.porciones===porciones).map(d=>d.i?.nombre).join(', ')}</p>}
 <p className="text-xs text-neutral-400">Estimación por ingredientes; no incluye otros gastos ni reserva existencias. Guardar no modifica el modo de stock.</p>
 {error&&<p role="alert" className="text-rose-300">{error}</p>}
 <div className="grid grid-cols-2 gap-3"><button type="button" disabled={ocupado} className={boton} onClick={cerrar}>Cancelar</button><button disabled={!valido||ocupado||falloCarga} className={boton+' bg-amber-400 text-neutral-950 font-semibold'}>{ocupado?'Guardando...':'Guardar receta'}</button></div>
 </form>}
 {cargando&&<button className={boton+' mt-4'} onClick={cerrar}>Cerrar</button>}
 </dialog>;
}
