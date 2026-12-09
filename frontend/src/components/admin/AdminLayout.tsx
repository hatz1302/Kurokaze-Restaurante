import { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Flame, Users, LayoutDashboard, Utensils, ChefHat, Wallet, ShieldCheck, Search, RefreshCw, LogOut, Menu, Package } from 'lucide-react';
import { obtenerToken, obtenerUsuario, limpiarSesion } from '../../utils/sesion';
import { TrabajadorModal, type Trabajador, type Accion } from './TrabajadorModal';
import { DashboardView } from './DashboardView';
import { MesasView } from './MesasView';
import { ProductosView } from './ProductosView';
import { InventarioView } from './InventarioView';
import type { Rol } from '../../types/kurokaze';

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const roles = ['Mozo', 'Cocinero', 'Cajero', 'Admin'] as const;
const tarjetas = [{ rol: 'Mozo', titulo: 'Mozos', Icon: Utensils }, { rol: 'Cocinero', titulo: 'Cocina', Icon: ChefHat }, { rol: 'Cajero', titulo: 'Caja', Icon: Wallet }, { rol: 'Admin', titulo: 'Administradores', Icon: ShieldCheck }] as const;

export function AdminLayout() {
  const navigate = useNavigate();
  const ruta = useLocation().pathname;
  const vistaDashboard = ruta === '/admin';
  const vistaMesas = ruta === '/admin/mesas';
  const vistaProductos = ruta === '/admin/productos';
  const vistaInventario = ruta === '/admin/inventario';
  const token = obtenerToken();
  const usuario = obtenerUsuario();
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [rol, setRol] = useState<Rol | ''>('');
  const [estado, setEstado] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [revision, setRevision] = useState(0);
  const [accion, setAccion] = useState<Accion | null>(null);
  const [aviso, setAviso] = useState('');
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function cargar() {
      try {
        const res = await fetch(API + '/usuarios', { headers: { Authorization: 'Bearer ' + token }, signal: controller.signal });
        if (res.status === 401) { limpiarSesion(); navigate('/login', { replace: true }); return; }
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'No se pudo cargar el equipo');
        if (!controller.signal.aborted) { setTrabajadores(data); setError(''); }
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Error de conexión');
      } finally { if (!controller.signal.aborted) setCargando(false); }
    }
    void cargar();
    return () => controller.abort();
  }, [token, revision, navigate]);
  const visibles = trabajadores.filter(u => (!rol || u.rol === rol) && (!estado || u.activo === (estado === 'activo')) && (u.nombre + ' ' + u.email).toLowerCase().includes(busqueda.trim().toLowerCase()));
  const campo = 'rounded-lg border border-white/15 bg-neutral-900 px-3 py-2 text-sm text-neutral-100 focus:outline-none focus:border-amber-400';
  const enlace = 'flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-neutral-300 hover:bg-white/5';
  return <div className="kuro-staff kuro-interactions min-h-screen bg-neutral-950 text-neutral-100 lg:flex">
    <aside className="lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:self-start lg:max-h-dvh lg:overflow-y-auto border-b lg:border-b-0 lg:border-r border-white/10 bg-neutral-900/60 p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3"><Flame className="text-[var(--kuro-gold)]" size={28}/><div><p className="text-xs text-[var(--kuro-gold)] tracking-widest">黒風 · クロカゼ</p><p className="font-japonesa text-xl text-[#e1c997] tracking-wider">KUROKAZE</p></div></div>
        <button type="button" className="lg:hidden p-2" aria-label="Menú de navegación" aria-expanded={menu} onClick={()=>setMenu(v=>!v)}><Menu/></button>
      </div>
      <nav className={(menu ? 'block' : 'hidden') + ' lg:block mt-8 space-y-2'}>
        <p className="text-xs text-neutral-500 uppercase tracking-widest px-3 mb-3">Administración</p>
        <Link onClick={()=>setMenu(false)} to="/admin" aria-current={vistaDashboard?'page':undefined} className={enlace+(vistaDashboard?' bg-[var(--kuro-gold)]/10 text-amber-300':'')}><LayoutDashboard size={18}/> Dashboard</Link>
        <Link onClick={()=>setMenu(false)} to="/admin/trabajadores" aria-current={ruta === '/admin/trabajadores'?'page':undefined} className={enlace+(!vistaDashboard&&!vistaMesas&&!vistaProductos&&!vistaInventario?' bg-[var(--kuro-gold)]/10 text-amber-300':'')}><Users size={18}/> Trabajadores</Link>
        <Link onClick={()=>setMenu(false)} to="/admin/mesas" aria-current={vistaMesas?'page':undefined} className={enlace+(vistaMesas?' bg-[var(--kuro-gold)]/10 text-amber-300':'')}><Utensils size={18}/> Mesas y QR</Link>
        <Link onClick={()=>setMenu(false)} to="/admin/productos" aria-current={vistaProductos?'page':undefined} className={enlace+(vistaProductos?' bg-[var(--kuro-gold)]/10 text-amber-300':'')}><Utensils size={18}/> Productos</Link>
        <Link onClick={()=>setMenu(false)} to="/admin/inventario" aria-current={vistaInventario?'page':undefined} className={enlace+(vistaInventario?' bg-[var(--kuro-gold)]/10 text-amber-300':'')}><Package size={18}/> Inventario</Link>
        <Link onClick={()=>setMenu(false)} to="/admin/operativo" className={enlace}><LayoutDashboard size={18}/> Panel operativo</Link>
        <Link onClick={()=>setMenu(false)} to="/mesas" className={enlace}><Utensils size={18}/> Atención de mesas</Link>
        <Link onClick={()=>setMenu(false)} to="/cocina" className={enlace}><ChefHat size={18}/> Cocina</Link>
        <Link onClick={()=>setMenu(false)} to="/caja" className={enlace}><Wallet size={18}/> Caja</Link>
        <div className="border-t border-white/10 pt-4 mt-6"><p className="px-3 text-sm text-neutral-300 break-words">{usuario?.nombre}</p><button type="button" className={enlace + ' w-full'} onClick={()=>{limpiarSesion();navigate('/login',{replace:true});}}><LogOut size={18}/> Cerrar sesión</button></div>
      </nav>
    </aside>
    <main className="flex-1 min-w-0 p-4 sm:p-8 text-left">
      {vistaDashboard ? <DashboardView /> : vistaMesas ? <MesasView /> : vistaProductos ? <ProductosView /> : vistaInventario ? <InventarioView /> : <>
      <header className="flex flex-wrap items-center justify-between gap-4 mb-7"><div><p className="text-xs uppercase tracking-widest text-[var(--kuro-gold)]">Equipo del restaurante</p><h1 className="text-3xl font-semibold mt-2">Trabajadores</h1><p className="text-sm text-neutral-400 mt-2">Gestiona las cuentas y el estado de tu equipo.</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={()=>{setAviso('');setAccion({tipo:'crear'});}} className="rounded-lg bg-[var(--kuro-gold)] px-4 py-2 text-sm font-semibold text-neutral-950">+ Nuevo trabajador</button><button type="button" className={campo + ' flex items-center gap-2'} onClick={()=>{setCargando(true);setRevision(v=>v+1);}} disabled={cargando}><RefreshCw size={16}/> Actualizar</button></div></header>
      {aviso&&<p role="status" className="mb-4 text-sm text-emerald-300">{aviso}</p>}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-7">{tarjetas.map(({rol:r,titulo,Icon})=><div key={r} className="rounded-xl border border-white/10 bg-neutral-900 p-4"><Icon size={20} className="text-[var(--kuro-gold)] mb-3"/><p className="text-2xl font-semibold">{cargando || error ? '—' : trabajadores.filter(u=>u.rol===r).length}</p><p className="text-sm text-neutral-400">{titulo}</p></div>)}</div>
      <section className="rounded-xl border border-white/10 bg-neutral-900/50 p-4">
        <div className="flex flex-wrap gap-3 mb-5"><div className="relative flex-1 min-w-48"><Search size={17} className="absolute left-3 top-3 text-neutral-400"/><input aria-label="Buscar trabajador" placeholder="Buscar nombre o correo" className={campo+' w-full pl-10'} value={busqueda} onChange={e=>setBusqueda(e.target.value)}/></div><select aria-label="Filtrar rol" className={campo} value={rol} onChange={e=>setRol(e.target.value as Rol | '')}><option value="">Todos los roles</option>{roles.map(r=><option key={r}>{r}</option>)}</select><select aria-label="Filtrar estado" className={campo} value={estado} onChange={e=>setEstado(e.target.value)}><option value="">Todos los estados</option><option value="activo">Activos</option><option value="inactivo">Inactivos</option></select></div>
        {error ? <p role="alert" className="text-rose-300 p-4">{error}</p> : cargando ? <p className="p-4 text-neutral-400">Cargando trabajadores...</p> : <><div className="overflow-x-auto"><table className="w-full text-left text-sm whitespace-nowrap"><thead className="text-neutral-400 border-b border-white/10"><tr>{['Trabajador','Rol','Estado','Contraseña','Último acceso','Acciones'].map(t=><th key={t} scope="col" className="p-3 font-medium">{t}</th>)}</tr></thead><tbody>{visibles.map(u=><tr key={u.id} className="border-b border-white/5"><td className="p-3"><p className="font-medium">{u.nombre}</p><p className="text-xs text-neutral-400 mt-1">{u.email}</p></td><td className="p-3">{u.rol}</td><td className={'p-3 '+(u.activo?'text-emerald-300':'text-rose-300')}>{u.activo?'Activo':'Inactivo'}</td><td className="p-3 text-neutral-400">{u.debeCambiarPassword?'Cambio pendiente':'Personal / vigente'}</td><td className="p-3 text-neutral-400">{u.ultimoAcceso?new Date(u.ultimoAcceso).toLocaleString('es-PE'):'Sin registro'}</td><td className="p-3"><div className="flex gap-2"><button type="button" className="text-amber-300 hover:underline" onClick={()=>{setAviso('');setAccion({tipo:'editar',usuario:u});}}>Editar</button>{u.rol!=='Admin'&&<><button type="button" className="text-neutral-300 hover:underline" onClick={()=>{setAviso('');setAccion({tipo:'password',usuario:u});}}>Contraseña</button><button type="button" className={u.activo?'text-rose-300 hover:underline':'text-emerald-300 hover:underline'} onClick={()=>{setAviso('');setAccion({tipo:'estado',usuario:u});}}>{u.activo?'Desactivar':'Reactivar'}</button></>}</div></td></tr>)}</tbody></table></div>{!visibles.length&&<p className="p-5 text-center text-neutral-400">No se encontraron trabajadores.</p>}<p className="text-xs text-neutral-400 mt-4">{visibles.length} de {trabajadores.length} trabajadores</p></>}
      </section>
      {accion&&<TrabajadorModal accion={accion} token={token} cerrar={()=>setAccion(null)} actualizar={()=>{setAviso('Operación realizada correctamente.');setCargando(true);setRevision(v=>v+1);}} sesionInvalida={()=>{limpiarSesion();navigate('/login',{replace:true});}}/>}
      </>}
    </main>
  </div>;
}
