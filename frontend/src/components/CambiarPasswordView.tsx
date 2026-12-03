import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { obtenerToken, obtenerUsuario, limpiarSesion } from '../utils/sesion';

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

export function CambiarPasswordView() {
  const navigate = useNavigate();
  const token = obtenerToken();
  const usuario = obtenerUsuario();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  if (!token || !usuario) return <Navigate to="/login" replace />;
  const salir = () => { limpiarSesion(); navigate('/login', { replace: true }); };
  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (nueva !== confirmar || nueva === actual || nueva.length < 12 || new TextEncoder().encode(nueva).length > 72) {
      setError('Las contraseñas deben coincidir, ser diferentes de la actual y tener entre 12 caracteres y 72 bytes.');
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
  const campo = 'w-full rounded-xl bg-neutral-900 border border-white/15 p-3 focus:outline-none focus:border-amber-400';
  return <main className="min-h-screen bg-neutral-950 text-neutral-100 grid place-items-center p-4">
    <section className="w-full max-w-md rounded-2xl border border-white/10 bg-neutral-900/50 p-6 sm:p-8">
      <header className="text-center mb-6">
        <KeyRound className="mx-auto text-amber-400 mb-3" size={32} />
        <p className="text-amber-400 tracking-widest text-xs">KUROKAZE</p>
        <h1 className="text-2xl font-semibold mt-2">Cambia tu contraseña</h1>
        <p className="text-sm text-neutral-400 mt-2">Hola, {usuario.nombre}. Elige una contraseña personal para continuar.</p>
      </header>
      <form onSubmit={enviar} className="space-y-4">
        <label className="block text-sm">Contraseña actual<input className={campo} type="password" autoComplete="current-password" value={actual} onChange={e=>setActual(e.target.value)} required /></label>
        <label className="block text-sm">Nueva contraseña<input className={campo} type="password" autoComplete="new-password" minLength={12} value={nueva} onChange={e=>setNueva(e.target.value)} required /></label>
        <label className="block text-sm">Confirmar contraseña<input className={campo} type="password" autoComplete="new-password" value={confirmar} onChange={e=>setConfirmar(e.target.value)} required /></label>
        <p className="text-xs text-neutral-400">Mínimo 12 caracteres. Después deberás iniciar sesión nuevamente.</p>
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        <button disabled={ocupado} className="w-full rounded-xl bg-amber-400 text-neutral-950 font-semibold p-3 disabled:opacity-50">{ocupado ? 'Guardando...' : 'Guardar contraseña'}</button>
        <button type="button" onClick={salir} className="w-full text-sm text-neutral-400 hover:text-white">Volver al inicio de sesión</button>
      </form>
    </section>
  </main>;
}
