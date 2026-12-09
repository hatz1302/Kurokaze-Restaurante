import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { KeyRound, Eye, EyeOff } from 'lucide-react';
import { obtenerToken, obtenerUsuario, limpiarSesion } from '../utils/sesion';

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

export function CambiarPasswordView() {
  const navigate = useNavigate();
  const token = obtenerToken();
  const usuario = obtenerUsuario();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [visibles, setVisibles] = useState([false, false, false]);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  if (!token || !usuario) return <Navigate to="/login" replace />;
  const salir = () => { limpiarSesion(); navigate('/login', { replace: true }); };
  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (nueva !== confirmar || nueva === actual || nueva.length < 8 || new TextEncoder().encode(nueva).length > 72) {
      setError('Las contraseñas deben coincidir, ser diferentes de la actual y tener al menos 8 caracteres y máximo 72 bytes.');
      return;
    }
    setOcupado(true);
    try {
      const res = await fetch(API + '/auth/password', {
        method: 'PATCH',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ passwordActual: actual, passwordNueva: nueva })
      });
      const data = await res.json();
      if (!res.ok) { setError(data.message || 'No se pudo cambiar la contraseña'); return; }
      salir();
    } catch { setError('No se pudo conectar al servidor'); }
    finally { setOcupado(false); }
  }
  const campo = 'w-full rounded-xl bg-neutral-900 border border-white/15 p-3 pr-12 focus:outline-none focus:border-amber-400';
  return <main className="kuro-staff kuro-interactions min-h-screen bg-neutral-950 text-neutral-100 grid place-items-center p-4">
    <section className="w-full max-w-md rounded-2xl border border-white/10 bg-neutral-900/50 p-6 sm:p-8">
      <header className="text-center mb-6">
        <KeyRound className="mx-auto text-[var(--kuro-gold)] mb-3" size={32} />
        <p className="text-[var(--kuro-gold)] tracking-widest text-xs">KUROKAZE</p>
        <h1 className="text-2xl font-semibold mt-2">Cambia tu contraseña</h1>
        <p className="text-sm text-neutral-400 mt-2">Hola, {usuario.nombre}. Elige una contraseña personal para continuar.</p>
      </header>
      <form onSubmit={enviar} className="space-y-4">
        <label className="block text-sm">Contraseña actual<span className="relative block mt-1"><input className={campo} type={visibles[0] ? 'text' : 'password'} autoComplete="current-password" value={actual} onChange={e=>setActual(e.target.value)} required /><button type="button" aria-label={(visibles[0] ? 'Ocultar: ' : 'Mostrar: ') + 'Contraseña actual'} aria-pressed={visibles[0]} onClick={()=>setVisibles(old=>old.map((v,i)=>i===0 ? !v : v))} className="absolute right-1 inset-y-0 px-3 flex items-center text-neutral-400 hover:text-[var(--kuro-gold)]">{visibles[0] ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
        <label className="block text-sm">Nueva contraseña<span className="relative block mt-1"><input className={campo} type={visibles[1] ? 'text' : 'password'} autoComplete="new-password" minLength={8} value={nueva} onChange={e=>setNueva(e.target.value)} required /><button type="button" aria-label={(visibles[1] ? 'Ocultar: ' : 'Mostrar: ') + 'Nueva contraseña'} aria-pressed={visibles[1]} onClick={()=>setVisibles(old=>old.map((v,i)=>i===1 ? !v : v))} className="absolute right-1 inset-y-0 px-3 flex items-center text-neutral-400 hover:text-[var(--kuro-gold)]">{visibles[1] ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
        <label className="block text-sm">Confirmar contraseña<span className="relative block mt-1"><input className={campo} type={visibles[2] ? 'text' : 'password'} autoComplete="new-password" value={confirmar} onChange={e=>setConfirmar(e.target.value)} required /><button type="button" aria-label={(visibles[2] ? 'Ocultar: ' : 'Mostrar: ') + 'Confirmar contraseña'} aria-pressed={visibles[2]} onClick={()=>setVisibles(old=>old.map((v,i)=>i===2 ? !v : v))} className="absolute right-1 inset-y-0 px-3 flex items-center text-neutral-400 hover:text-[var(--kuro-gold)]">{visibles[2] ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
        <p className="text-xs text-neutral-400">Mínimo 8 caracteres. Después deberás iniciar sesión nuevamente.</p>
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        <button disabled={ocupado} className="w-full rounded-xl bg-[var(--kuro-gold)] text-neutral-950 font-semibold p-3 disabled:opacity-50">{ocupado ? 'Guardando...' : 'Guardar contraseña'}</button>
        <button type="button" onClick={salir} className="w-full text-sm text-neutral-400 hover:text-white">Volver al inicio de sesión</button>
      </form>
    </section>
  </main>;
}
