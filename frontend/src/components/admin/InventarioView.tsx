import { io } from 'socket.io-client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { obtenerToken, limpiarSesion } from '../../utils/sesion';
type Ingrediente = {_id:string;nombre:string;unidad:'g'|'ml'|'und';stockActual:number;stockMinimo:number;costoUnitario:number|null;activo:boolean};
type Movimiento = {_id:string;tipo:string;variacion:number;stockAnterior:number;stockPosterior:number;motivo:string;responsable:string;createdAt:string};
type Accion = {tipo:'crear'}|{tipo:'editar'|'movimiento'|'historial';ingrediente:Ingrediente};
const API=import.meta.env.VITE_API_URL||'http://localhost:4000/api';
const campo='w-full rounded-lg border border-white/15 bg-neutral-900 px-3 py-2 text-sm text-neutral-100 focus:border-amber-400';
const boton='h-10 rounded-lg border border-white/15 px-3 text-sm flex items-center justify-center disabled:opacity-40';
const dorado=boton+' bg-[var(--kuro-gold)] text-neutral-950 font-semibold';
const dinero=(n:number)=>n.toLocaleString('es-PE',{style:'currency',currency:'PEN'});
const cantidad=(n:number,u:string)=>n.toLocaleString('es-PE')+' '+u;
const estado=(i:Ingrediente)=>!i.activo?'Inactivo':i.stockActual===0?'Agotado':i.stockActual<=i.stockMinimo?'Stock bajo':'Disponible';
function Modal({accion, cerrar, solicitar, actualizar}:{accion:Accion;cerrar:()=>void;solicitar:(ruta:string,metodo?:string,body?:object)=>Promise<unknown>;actualizar:()=>void}){
 const i=accion.tipo==='crear'?null:accion.ingrediente;
 const [nombre,setNombre]=useState(i?.nombre||'');
 const [unidad,setUnidad]=useState(i?.unidad||'g');
 const [minimo,setMinimo]=useState(String(i?.stockMinimo??0));
 const [costo,setCosto]=useState(i?.costoUnitario==null?'':String(i.costoUnitario));
 const [tipo,setTipo]=useState('Entrada');
 const [valor,setValor]=useState('');
 const [escala,setEscala]=useState('base');
 const [motivo,setMotivo]=useState('');
 const [error,setError]=useState('');
 const [ocupado,setOcupado]=useState(false);
 const [historial,setHistorial]=useState<Movimiento[]|null>(null);
 const clave=useRef('');
 const intento=useRef('');
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const d=ref.current;d?.showModal();return()=>d?.close();},[]);
 useEffect(()=>{if(accion.tipo!=='historial'||!i)return;let vigente=true;solicitar('/ingredientes/'+i._id+'/movimientos').then(v=>{if(vigente)setHistorial(v as Movimiento[]);}).catch(e=>{if(vigente)setError(e.message);});return()=>{vigente=false;};},[accion.tipo,i,solicitar]);
 const variacion=Number(valor)*(escala==='mayor'?1000:1)*(['Salida','Merma'].includes(tipo)?-1:1);
 async function enviar(e:FormEvent){
  e.preventDefault();if(ocupado)return;setOcupado(true);setError('');
  try{
   if(accion.tipo==='movimiento'){
    if(!Number.isSafeInteger(variacion)||!variacion)throw Error('La cantidad debe equivaler a unidades base enteras y no ser cero.');
    const datos={tipo,variacion,motivo:motivo.trim()};const firma=JSON.stringify(datos);
    if(intento.current!==firma){clave.current=globalThis.crypto.randomUUID?.()||Array.from(globalThis.crypto.getRandomValues(new Uint32Array(4))).join('-');intento.current=firma;}
    await solicitar('/ingredientes/'+i?._id+'/movimientos','POST',{...datos,claveOperacion:clave.current});
   }else{
    const datos={nombre,stockMinimo:Number(minimo),costoUnitario:costo.trim()===''?null:Number(costo)};
    await solicitar(accion.tipo==='crear'?'/ingredientes':'/ingredientes/'+i?._id,accion.tipo==='crear'?'POST':'PATCH',accion.tipo==='crear'?{...datos,unidad}:datos);
   }
   actualizar();cerrar();
  }catch(e){setError(e instanceof Error?e.message:'Error al guardar');}finally{setOcupado(false);}
 }
 return <dialog ref={ref} onCancel={e=>{e.preventDefault();if(!ocupado)cerrar();}} aria-labelledby="inventario-titulo" className="fixed inset-0 m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl border border-white/15 bg-neutral-900 p-6 text-neutral-100 backdrop:bg-black/70">
 <h2 id="inventario-titulo" className="text-xl font-semibold text-amber-200 mb-4">{accion.tipo==='crear'?'Nuevo ingrediente':accion.tipo==='editar'?'Editar ingrediente':accion.tipo==='movimiento'?'Registrar movimiento':'Historial de movimientos'}</h2>
 {i&&<p className="mb-4 text-sm text-neutral-400">{i.nombre} · Stock: {cantidad(i.stockActual,i.unidad)}</p>}
 {accion.tipo==='historial'?<><div className="space-y-3">{historial===null&&!error?<p>Cargando...</p>:historial?.length===0?<p>Sin movimientos.</p>:historial?.map(m=><article key={m._id} className="rounded-lg border border-white/10 p-3"><div className="flex justify-between gap-2"><strong>{m.tipo}</strong><span className={m.variacion>0?'text-emerald-300':'text-rose-300'}>{m.variacion>0?'+':''}{cantidad(m.variacion,unidad)}</span></div><p className="text-sm">{m.motivo}</p><p className="text-xs text-neutral-400">{cantidad(m.stockAnterior,unidad)} → {cantidad(m.stockPosterior,unidad)} · {new Date(m.createdAt).toLocaleString('es-PE')}</p><p className="text-xs text-neutral-400 break-all">Responsable: {m.responsable||'Sistema'}</p></article>)}</div>{error&&<p role="alert" className="text-rose-300">{error}</p>}<button className={boton+' w-full mt-4'} onClick={cerrar}>Cerrar</button></>:<form onSubmit={enviar} className="space-y-4">
 {accion.tipo==='movimiento'?<>
 <label className="block text-sm">Tipo<select className={campo} value={tipo} onChange={e=>setTipo(e.target.value)}>{['Entrada','Salida','Merma','Ajuste'].map(t=><option key={t}>{t}</option>)}</select></label>
 <div className="grid grid-cols-2 gap-3"><label className="block text-sm">Cantidad<input required type="number" step="any" min={tipo==='Ajuste'?undefined:0} className={campo} value={valor} onChange={e=>setValor(e.target.value)}/></label><label className="block text-sm">Unidad<select className={campo} value={escala} onChange={e=>setEscala(e.target.value)}><option value="base">{unidad}</option>{unidad!=='und'&&<option value="mayor">{unidad==='g'?'kg':'L'}</option>}</select></label></div>
 <p className="text-xs text-neutral-400">En ajustes usa una cantidad negativa para disminuir existencias.</p>
 <label className="block text-sm">Motivo<textarea required maxLength={500} className={campo} value={motivo} onChange={e=>setMotivo(e.target.value)}/></label>
 <p className="text-sm">Saldo estimado: {cantidad((i?.stockActual??0)+variacion,unidad)}</p>
 </>:<>
 <label className="block text-sm">Nombre<input required maxLength={120} className={campo} value={nombre} onChange={e=>setNombre(e.target.value)}/></label>
 <label className="block text-sm">Unidad base<select disabled={!!i} className={campo} value={unidad} onChange={e=>setUnidad(e.target.value as Ingrediente['unidad'])}><option value="g">Gramos</option><option value="ml">Mililitros</option><option value="und">Unidades</option></select></label>
 <label className="block text-sm">Stock mínimo ({unidad})<input required type="number" min="0" step="1" className={campo} value={minimo} onChange={e=>setMinimo(e.target.value)}/></label>
 <label className="block text-sm">Costo por {unidad} (S/)<input type="number" min="0" step="any" className={campo} value={costo} onChange={e=>setCosto(e.target.value)} placeholder="Pendiente de configurar"/></label>
 <p className="text-xs text-neutral-400">Las existencias solo se modifican mediante movimientos.</p>
 </>}
 {error&&<p role="alert" className="text-rose-300 text-sm">{error}</p>}
 <div className="grid grid-cols-2 gap-3"><button type="button" disabled={ocupado} className={boton} onClick={cerrar}>Cancelar</button><button disabled={ocupado} className={dorado}>{ocupado?'Guardando...':'Confirmar'}</button></div>
 </form>}</dialog>;
}
export function InventarioView(){
 const navigate=useNavigate();const token=obtenerToken();
 const [lista,setLista]=useState<Ingrediente[]>([]);const [revision,setRevision]=useState(0);const [error,setError]=useState('');const [cargando,setCargando]=useState(true);const [busqueda,setBusqueda]=useState('');const [filtro,setFiltro]=useState('');const [accion,setAccion]=useState<Accion|null>(null);const [aviso,setAviso]=useState('');
 const solicitar=useCallback(async(ruta:string,metodo='GET',body?:object)=>{
 const res=await fetch(API+ruta,{method:metodo,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
 if(res.status===401){limpiarSesion();navigate('/login',{replace:true});throw Error('Sesión vencida');}
 const data=await res.json();if(!res.ok)throw Error(data.message||'Error de inventario');return data;
 },[token,navigate]);
 const [conectado,setConectado]=useState(false);
 useEffect(()=>{if(!token)return;const socket=io(import.meta.env.VITE_SOCKET_URL||'http://localhost:4000',{auth:{token}});const actualizar=()=>setRevision(v=>v+1);socket.on('connect',()=>{setConectado(true);actualizar();});socket.on('disconnect',()=>setConectado(false));socket.on('connect_error',()=>setConectado(false));socket.on('stock:actualizado',actualizar);socket.on('producto:actualizado',actualizar);return()=>{socket.removeAllListeners();socket.disconnect();};},[token]);
 useEffect(()=>{let vigente=true;solicitar('/ingredientes').then(v=>{if(vigente){setLista(v as Ingrediente[]);setError('');}}).catch(e=>{if(vigente)setError(e.message);}).finally(()=>{if(vigente)setCargando(false);});return()=>{vigente=false;};},[solicitar,revision]);
 const activos=lista.filter(i=>i.activo);const pendientes=activos.filter(i=>i.stockActual>0&&i.costoUnitario==null).length;
 const valor=activos.reduce((s,i)=>s+i.stockActual*(i.costoUnitario??0),0);
 const visibles=lista.filter(i=>i.nombre.toLowerCase().includes(busqueda.trim().toLowerCase())&&(!filtro||estado(i)===filtro));
 const tarjetas=[['Ingredientes',lista.length],['Stock bajo',activos.filter(i=>estado(i)==='Stock bajo').length],['Agotados',activos.filter(i=>estado(i)==='Agotado').length],['Valor conocido',dinero(valor)]];
 return <><header className="flex flex-wrap justify-between items-center gap-4 mb-6"><div><p className="text-xs font-medium text-[var(--kuro-gold)]">Control de insumos</p><h1 className="text-2xl sm:text-3xl font-semibold mt-2">Inventario</h1><p className="text-sm text-neutral-400">Gestiona existencias, costos y movimientos.</p></div><div className="flex flex-wrap gap-2"><span role="status" className={conectado?"text-emerald-300 text-sm self-center":"text-amber-300 text-sm self-center"}>{conectado?"En tiempo real":"Sin conexión en tiempo real"}</span><button className={dorado} onClick={()=>setAccion({tipo:'crear'})}>+ Nuevo ingrediente</button><button className={boton} onClick={()=>{setCargando(true);setRevision(v=>v+1);}}>Actualizar</button></div></header>
 {aviso&&<p role="status" className="text-emerald-300 mb-4">{aviso}</p>}
 <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-3">{tarjetas.map(([n,v])=><div key={n} className="rounded-xl border border-white/10 bg-neutral-900 p-4"><p className="text-2xl font-semibold text-amber-200">{cargando||error?'—':v}</p><p className="text-sm text-neutral-400">{n}</p></div>)}</div>
 {pendientes>0&&<p className="text-xs text-amber-300 mb-4">Valor parcial: {pendientes} ingredientes con existencias sin costo registrado.</p>}
 <div className="grid sm:grid-cols-2 gap-3 mb-5"><input aria-label="Buscar ingrediente" className={campo} placeholder="Buscar ingrediente..." value={busqueda} onChange={e=>setBusqueda(e.target.value)}/><select aria-label="Estado" className={campo} value={filtro} onChange={e=>setFiltro(e.target.value)}><option value="">Todos los estados</option>{['Disponible','Stock bajo','Agotado','Inactivo'].map(e=><option key={e}>{e}</option>)}</select></div>
 {error?<p role="alert" className="text-rose-300">{error}</p>:cargando?<p>Cargando inventario...</p>:<div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">{visibles.map(i=><article key={i._id} className="flex flex-col gap-2 rounded-xl border border-white/10 bg-neutral-900 p-4"><h2 className="font-semibold text-amber-200 break-words">{i.nombre}</h2><p className="text-2xl">{cantidad(i.stockActual,i.unidad)}</p><p className={'text-sm '+(estado(i)==='Disponible'?'text-emerald-300':estado(i)==='Stock bajo'?'text-amber-300':'text-rose-300')}>{estado(i)}</p><p className="text-xs text-neutral-400">Mínimo: {cantidad(i.stockMinimo,i.unidad)}</p><p className="text-xs text-neutral-400">Costo: {i.costoUnitario==null?'Pendiente':'S/ '+i.costoUnitario.toLocaleString('es-PE',{maximumFractionDigits:10})+' / '+i.unidad}</p><div className="grid gap-2 mt-auto pt-3"><button className={boton} onClick={()=>setAccion({tipo:'editar',ingrediente:i})}>Editar</button><button disabled={!i.activo} className={dorado} onClick={()=>setAccion({tipo:'movimiento',ingrediente:i})}>Registrar movimiento</button><button className={boton} onClick={()=>setAccion({tipo:'historial',ingrediente:i})}>Ver historial</button></div></article>)}{!visibles.length&&<p>No se encontraron ingredientes.</p>}</div>}
 {accion&&<Modal accion={accion} cerrar={()=>setAccion(null)} solicitar={solicitar} actualizar={()=>{setAviso('Operación realizada correctamente.');setRevision(v=>v+1);}}/>}</>;
}
