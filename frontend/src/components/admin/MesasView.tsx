import { useEffect, useState, useRef, type FormEvent } from 'react';
import { io } from 'socket.io-client';
import { useNavigate } from 'react-router-dom';
import { Users, LayoutGrid, RefreshCw, Pencil, Plus } from 'lucide-react';
import { MesaQRModal } from './MesaQRModal';
import { obtenerToken, limpiarSesion } from '../../utils/sesion';
type Mesa = { _id: string; codigo: string; piso: number; capacidad: number; activo?: boolean; estado: 'Libre' | 'Ocupada'; ordenActiva: string | null; qrId: string };
type Accion = { tipo: 'crear' } | { tipo: 'editar' | 'estado'; mesa: Mesa };
const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const SOCKET = import.meta.env.VITE_SOCKET_URL || 'http://localhost:4000';
const pisos = ['Primer piso', 'Segundo piso', 'Bar'];
const campo = 'rounded-lg border border-white/15 bg-neutral-900 px-3 py-2 text-sm focus:outline-none focus:border-amber-400';
const dorado = 'rounded-lg bg-[var(--kuro-gold)] px-4 py-2 text-sm font-semibold text-neutral-950 disabled:opacity-50';
function MesaModal({ accion, cerrar, guardar }: { accion: Accion; cerrar: () => void; guardar: (ruta: string, metodo: string, body: object) => Promise<void> }) {
  const mesa = accion.tipo === 'crear' ? null : accion.mesa;
  const [codigo, setCodigo] = useState(mesa?.codigo || '');
  const [piso, setPiso] = useState(mesa?.piso || 1);
  const [capacidad, setCapacidad] = useState(mesa?.capacidad || 4);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (ocupado) return;
    setOcupado(true); setError('');
    try {
      await guardar(accion.tipo === 'crear' ? '/mesas' : '/mesas/' + mesa?._id + (accion.tipo === 'estado' ? '/estado' : ''), accion.tipo === 'crear' ? 'POST' : 'PATCH', accion.tipo === 'estado' ? { activo: mesa?.activo === false } : accion.tipo === 'crear' ? { codigo: codigo.trim().toUpperCase(), piso, capacidad } : { piso, capacidad });
      cerrar();
    } catch (e) { setError(e instanceof Error ? e.message : 'Error de conexión'); }
    finally { setOcupado(false); }
  }
  return <dialog ref={ref} aria-labelledby="mesa-titulo" onCancel={e=>{e.preventDefault();if(!ocupado)cerrar();}} className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-white/15 bg-neutral-900 p-6 text-neutral-100 backdrop:bg-black/70">
    <h2 id="mesa-titulo" className="text-xl text-amber-200 font-semibold mb-5">{accion.tipo==='crear'?'Nueva mesa':accion.tipo==='editar'?'Editar mesa':mesa?.activo===false?'Reactivar mesa':'Desactivar mesa'}</h2>
    <form onSubmit={enviar} className="space-y-4">
      {accion.tipo==='estado'?<p className="text-sm">¿Confirmas {mesa?.activo===false?'reactivar':'desactivar'} la mesa {mesa?.codigo}? Su historial y su identificador QR se conservarán.</p>:<>
        <label className="block text-sm">Código<input className={campo+' block w-full mt-1 uppercase'} required maxLength={20} pattern="[A-Za-z0-9-]{1,20}" value={codigo} readOnly={!!mesa} onChange={e=>setCodigo(e.target.value)} placeholder="P1-10"/></label>
        <label className="block text-sm">Ubicación<select className={campo+' block w-full mt-1'} value={piso} onChange={e=>setPiso(Number(e.target.value))}>{pisos.map((p,i)=><option key={p} value={i+1}>{p}</option>)}</select></label>
        <label className="block text-sm">Capacidad máxima<input type="number" min={1} max={30} step={1} required className={campo+' block w-full mt-1'} value={capacidad} onChange={e=>setCapacidad(Number(e.target.value))}/></label>
        <p className="text-xs text-neutral-400">{mesa?'El código y el identificador QR no se modifican.':'El identificador QR se genera automáticamente.'}</p>
      </>}
      {error&&<p role="alert" className="text-rose-300 text-sm">{error}</p>}
      <div className="flex gap-3"><button type="button" disabled={ocupado} onClick={cerrar} className={campo+' flex-1'}>Cancelar</button><button disabled={ocupado} className={dorado+' flex-1'}>{ocupado?'Guardando...':accion.tipo==='estado'?'Confirmar':'Guardar'}</button></div>
    </form>
  </dialog>;
}
export function MesasView() {
  const navigate = useNavigate();
  const token = obtenerToken();
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [piso, setPiso] = useState(1);
  const [filtro, setFiltro] = useState('todos');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [conectado, setConectado] = useState(false);
  const [revision, setRevision] = useState(0);
  const [mesaQR, setMesaQR] = useState<Mesa | null>(null);
  const [accion, setAccion] = useState<Accion | null>(null);
  useEffect(()=>{
    const controller = new AbortController();
    async function cargar(){
      try {
        const res = await fetch(API+'/mesas/admin',{headers:{Authorization:'Bearer '+token},signal:controller.signal});
        if(res.status===401){limpiarSesion();navigate('/login',{replace:true});return;}
        const data=await res.json();
        if(!res.ok)throw new Error(data.message||'Error al consultar mesas');
        if(!controller.signal.aborted){setMesas(data);setError('');}
      }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Error de conexión');}
      finally{if(!controller.signal.aborted)setCargando(false);}
    }
    void cargar();return()=>controller.abort();
  },[token,navigate,revision]);
  useEffect(() => {
    if (!token) return;
    const socket = io(SOCKET, { auth: { token } });
    const actualizar = () => setRevision(v => v + 1);
    socket.on('connect', () => { setConectado(true); actualizar(); });
    socket.on('disconnect', () => setConectado(false));
    socket.on('connect_error', () => setConectado(false));
    socket.on('mesa:actualizada', actualizar);
    return () => { socket.removeAllListeners(); socket.disconnect(); };
  }, [token]);
  async function guardar(ruta:string,metodo:string,body:object){
    const res=await fetch(API+ruta,{method:metodo,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
    if(res.status===401){limpiarSesion();navigate('/login',{replace:true});throw new Error('Sesión vencida');}
    const data=await res.json();if(!res.ok)throw new Error(data.message||'Error al guardar');
    setPiso(data.piso);setFiltro('todos');setAviso('Mesa actualizada correctamente.');setCargando(true);setRevision(v=>v+1);
  }
  const activas=mesas.filter(m=>m.activo!==false);
  const visibles=mesas.filter(m=>m.piso===piso&&(filtro==='todos'||(filtro==='inactivas'?m.activo===false:m.activo!==false&&m.estado===filtro)));
  return <>
    <header className="flex flex-wrap items-center justify-between gap-4 mb-7"><div><p className="text-xs font-medium text-[var(--kuro-gold)]">Distribución del restaurante</p><h1 className="text-2xl sm:text-3xl font-semibold mt-2">Mesas y códigos QR</h1><p className="text-sm text-neutral-400 mt-2">Administra las mesas, su ubicación y capacidad.</p></div><div className="flex gap-2 flex-wrap items-center"><div role="status" className={'inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold '+(conectado?'border-emerald-400/40 bg-emerald-950 text-emerald-300':'border-amber-400/40 bg-amber-950 text-amber-200')}><span aria-hidden="true" className={'h-2.5 w-2.5 shrink-0 rounded-full '+(conectado?'bg-emerald-400':'bg-amber-400')}/>{conectado?'En tiempo real':'Sin conexión en tiempo real'}</div><button type="button" className={dorado+' flex items-center gap-2'} onClick={()=>{setAviso('');setAccion({tipo:'crear'});}}><Plus size={17}/> Nueva mesa</button><button type="button" disabled={cargando} className={campo+' flex items-center gap-2'} onClick={()=>{setCargando(true);setRevision(v=>v+1);}}><RefreshCw size={16}/> Actualizar</button></div></header>

    {aviso&&<p role="status" className="mb-4 text-emerald-300 text-sm">{aviso}</p>}
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-6">{[{n:'Mesas totales',v:mesas.length},{n:'Mesas habilitadas',v:activas.length},{n:'Mesas ocupadas',v:activas.filter(m=>m.estado==='Ocupada').length},{n:'Capacidad habilitada',v:activas.reduce((s,m)=>s+m.capacidad,0)}].map(x=><div key={x.n} className="rounded-xl border border-white/10 bg-neutral-900 p-4"><LayoutGrid size={19} className="text-amber-400 mb-2"/><p className="text-2xl font-semibold">{cargando||error?'—':x.v}</p><p className="text-sm text-neutral-400">{x.n}</p></div>)}</div>
    <div className="flex flex-wrap items-center gap-2 mb-5">{pisos.map((p,i)=><button type="button" key={p} aria-pressed={piso===i+1} onClick={()=>setPiso(i+1)} className={campo+(piso===i+1?' border-amber-400 text-amber-300':'')}>{p}</button>)}<select aria-label="Filtrar mesas" className={campo+' sm:ml-auto'} value={filtro} onChange={e=>setFiltro(e.target.value)}><option value="todos">Todas</option><option value="Libre">Libres</option><option value="Ocupada">Ocupadas</option><option value="inactivas">Inactivas</option></select></div>
    {error?<p role="alert" className="text-rose-300">{error}</p>:cargando?<p className="text-neutral-400">Cargando mesas...</p>:<div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">{visibles.map(m=>{const bloqueada=m.estado==='Ocupada'||!!m.ordenActiva;return <article key={m._id} className="rounded-xl border border-white/10 bg-neutral-900 p-4"><div className="flex justify-between items-center gap-2"><h2 className="text-lg font-semibold text-amber-200">{m.codigo}</h2><span className={'text-xs '+(m.activo===false?'text-neutral-400':bloqueada?'text-amber-300':'text-emerald-300')}>{m.activo===false?'Inactiva':bloqueada?'Ocupada':'Libre'}</span></div><div className="my-5 flex justify-center"><div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 px-8 py-5 text-amber-200 flex items-center gap-2"><Users size={22}/><span className="text-xl font-semibold">{m.capacidad}</span></div></div><p className="text-xs text-center text-neutral-400 mb-4">Capacidad máxima · {m.capacidad} personas</p><div className="grid grid-cols-1 gap-2 border-t border-white/10 pt-3"><button type="button" disabled={bloqueada} className={campo+' w-full h-10 flex items-center justify-center gap-1 disabled:opacity-40'} onClick={()=>{setAviso('');setAccion({tipo:'editar',mesa:m});}}><Pencil size={14}/> Editar</button><button type="button" disabled={bloqueada} className={campo+' w-full h-10 text-center disabled:opacity-40 '+(m.activo===false?'text-emerald-300':'text-rose-300')} onClick={()=>{setAviso('');setAccion({tipo:'estado',mesa:m});}}>{m.activo===false?'Reactivar':'Desactivar'}</button><button type="button" disabled={!m.qrId} onClick={()=>setMesaQR(m)} className={campo+' w-full h-10 text-center text-amber-300 disabled:opacity-40'}>Ver QR</button></div>{bloqueada&&<p className="text-xs text-neutral-400 mt-2">Configuración bloqueada durante la visita.</p>}</article>;})}{!visibles.length&&<p className="text-neutral-400">No hay mesas con estos filtros.</p>}</div>}
    {mesaQR&&<MesaQRModal mesa={mesaQR} cerrar={()=>setMesaQR(null)}/>}
    {accion&&<MesaModal accion={accion} cerrar={()=>setAccion(null)} guardar={guardar}/>}
  </>;
}
