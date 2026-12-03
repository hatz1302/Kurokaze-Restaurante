import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Copy, Eye, EyeOff } from 'lucide-react';
import type { Usuario, Rol } from '../../types/kurokaze';

export type Trabajador = Usuario & { activo: boolean; ultimoAcceso: string | null };
export type Accion = { tipo: 'crear' } | { tipo: 'editar' | 'estado' | 'password'; usuario: Trabajador };
type Resultado = { usuario: Trabajador; passwordTemporal?: string };
const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const roles: Rol[] = ['Mozo', 'Cocinero', 'Cajero', 'Admin'];

export function TrabajadorModal({ accion, token, cerrar, actualizar, sesionInvalida }: { accion: Accion; token: string | null; cerrar: () => void; actualizar: () => void; sesionInvalida: () => void }) {
  const u = accion.tipo === 'crear' ? null : accion.usuario;
  const [nombre, setNombre] = useState(u?.nombre || '');
  const [rol, setRol] = useState<Rol>(u?.rol || 'Mozo');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [visible, setVisible] = useState(false);
  const [copiado, setCopiado] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = dialog.current; d?.showModal(); return () => d?.close(); }, []);
  const titulo = resultado ? 'Credenciales temporales' : accion.tipo === 'crear' ? 'Nuevo trabajador' : accion.tipo === 'editar' ? 'Editar trabajador' : accion.tipo === 'password' ? 'Restablecer contraseña' : u?.activo ? 'Desactivar trabajador' : 'Reactivar trabajador';
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (ocupado || resultado) return;
    setError(''); setOcupado(true);
    const tipo = accion.tipo;
    const ruta = tipo === 'crear' ? '' : '/' + u?.id + (tipo === 'estado' ? '/estado' : tipo === 'password' ? '/password' : '');
    const body = tipo === 'crear' || tipo === 'editar' ? { nombre: nombre.trim(), rol } : tipo === 'estado' ? { activo: !u?.activo } : undefined;
    try {
      const res = await fetch(API + '/usuarios' + ruta, { method: tipo === 'crear' ? 'POST' : 'PATCH', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (res.status === 401) { sesionInvalida(); return; }
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'No se pudo completar la operación');
      actualizar();
      if (data.passwordTemporal) setResultado(data as Resultado); else cerrar();
    } catch (e) { setError(e instanceof Error ? e.message : 'Error de conexión'); }
    finally { setOcupado(false); }
  }
  async function copiar() {
    if (!resultado) return;
    try { await navigator.clipboard.writeText('Correo: ' + resultado.usuario.email + '\nContraseña temporal: ' + resultado.passwordTemporal); setCopiado('Credenciales copiadas'); }
    catch { setCopiado('No se pudo copiar. Puedes seleccionar el texto manualmente.'); setVisible(true); }
  }
  const campo = 'w-full mt-1 rounded-lg border border-white/15 bg-neutral-950 p-3 text-neutral-100 focus:outline-none focus:border-amber-400';
  return <dialog ref={dialog} onCancel={e=>{e.preventDefault(); if (!ocupado && !resultado) cerrar();}} className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-white/15 bg-neutral-900 p-6 text-neutral-100 backdrop:bg-black/70">
    <h2 className="text-xl font-semibold text-amber-200 mb-4">{titulo}</h2>
    {resultado ? <div className="space-y-4">
      <p className="text-sm text-neutral-300">Guarda estas credenciales antes de cerrar. La contraseña no volverá a mostrarse.</p>
      <label className="block text-sm">Correo<input readOnly className={campo} value={resultado.usuario.email}/></label>
      <label className="block text-sm">Contraseña temporal<span className="relative block"><input readOnly className={campo+' pr-12'} type={visible?'text':'password'} value={resultado.passwordTemporal || ''}/><button type="button" aria-label={visible?'Ocultar contraseña':'Mostrar contraseña'} aria-pressed={visible} className="absolute right-3 top-4" onClick={()=>setVisible(v=>!v)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></span></label>
      <button type="button" onClick={()=>void copiar()} className="flex items-center justify-center gap-2 w-full border border-amber-400/40 rounded-lg p-3 text-amber-200"><Copy size={16}/> Copiar credenciales</button>
      <p role="status" className="text-sm text-neutral-300">{copiado}</p>
      <p className="text-xs text-neutral-400">El trabajador deberá cambiar la contraseña al iniciar sesión.</p>
      <button type="button" onClick={cerrar} className="w-full rounded-lg bg-amber-400 p-3 text-neutral-950 font-semibold">Listo</button>
    </div> : <form onSubmit={enviar} className="space-y-4">
      {(accion.tipo==='crear'||accion.tipo==='editar') ? <>
        <label className="block text-sm">Nombre completo<input required minLength={2} maxLength={120} className={campo} value={nombre} onChange={e=>setNombre(e.target.value)}/></label>
        <label className="block text-sm">Rol<select className={campo} value={rol} disabled={u?.rol==='Admin'} onChange={e=>setRol(e.target.value as Rol)}>{roles.map(r=><option key={r} value={r}>{r==='Admin'?'Administrador':r}</option>)}</select></label>
        <p className="text-sm text-neutral-400">{u?'Correo conservado: '+u.email:'El correo y la contraseña temporal se generarán automáticamente.'}</p>
      </> : <><p className="font-medium">{u?.nombre}</p><p className="text-sm text-neutral-400">{u?.email}</p><p className="text-sm">{accion.tipo==='password'?'Se generará una nueva contraseña temporal y se cerrarán las sesiones anteriores.':u?.activo?'El trabajador perderá acceso al sistema. Su historial se conservará.':'El trabajador podrá volver a iniciar sesión con sus credenciales vigentes.'}</p></>}
      {error&&<p role="alert" className="text-sm text-rose-300">{error}</p>}
      <div className="flex gap-3"><button type="button" disabled={ocupado} onClick={cerrar} className="flex-1 rounded-lg border border-white/15 p-3">Cancelar</button><button disabled={ocupado} className="flex-1 rounded-lg bg-amber-400 text-neutral-950 font-semibold p-3 disabled:opacity-50">{ocupado?'Guardando...':accion.tipo==='crear'||accion.tipo==='editar'?'Guardar':'Confirmar'}</button></div>
    </form>}
  </dialog>;
}
