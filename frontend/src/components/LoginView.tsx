import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flame, Lock, Mail, Eye, EyeOff } from 'lucide-react';
import type { Usuario } from '../types/kurokaze';
import { guardarSesion, rutaPorDefectoRol } from '../utils/sesion';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

export function LoginView() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setCargando(true);

    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'No se pudo iniciar sesión');
        return;
      }

      const usuario: Usuario = data.usuario;
      guardarSesion(data.token, usuario);
      navigate(usuario.debeCambiarPassword ? '/cambiar-password' : rutaPorDefectoRol(usuario.rol), { replace: true });
    } catch {
      setError('No se pudo conectar con el servidor de Kurokaze');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-7 shadow-xl">
        <div className="flex flex-col items-center text-center mb-5">
          <div className="flex flex-col items-center justify-center gap-3 w-full">
            <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.2)]">
              <Flame className="w-6 h-6" />
            </div>
            <div className="text-center w-full">
              <span className="font-jp-sub block text-[11px] tracking-[0.35em] text-amber-400 font-semibold">
                黒風 · クロカゼ
              </span>
              <span className="font-japonesa block text-2xl sm:text-3xl font-extrabold tracking-[0.16em] bg-gradient-to-r from-amber-100 via-amber-300 to-orange-400 bg-clip-text text-transparent leading-tight">
                KUROKAZE
              </span>
            </div>
          </div>

          <p className="mt-3 text-[10px] sm:text-xs tracking-[0.14em] uppercase text-neutral-400">
            Restaurante · Bar Japonés
          </p>
        </div>

        <p className="text-sm text-neutral-400 mb-6 text-center">
          Inicia sesión con tu cuenta de staff para operar según tu rol.
        </p>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-left">
          <div>
            <label className="block text-xs text-neutral-400 mb-1">Correo</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-neutral-400 absolute left-3 top-3" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl bg-neutral-900 border border-white/10 pl-9 pr-3 py-2.5 text-sm text-neutral-100 focus:outline-none focus:border-amber-400"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-neutral-400 mb-1">Contraseña</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-neutral-400 absolute left-3 top-3" />
              <input
                type={visible ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl bg-neutral-900 border border-white/10 pl-9 pr-12 py-2.5 text-sm text-neutral-100 focus:outline-none focus:border-amber-400"
                required
              />
              <button type="button" onClick={() => setVisible(v => !v)} aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={visible} className="absolute right-1 inset-y-0 px-3 flex items-center text-neutral-400 hover:text-amber-400">
                {visible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={cargando}
            className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-neutral-950 font-semibold py-2.5 text-sm transition cursor-pointer"
          >
            {cargando ? 'Iniciando sesión...' : 'Entrar a Kurokaze'}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-white/10 text-xs text-neutral-400 space-y-1 text-center">
          <p className="font-medium text-neutral-300">Usuarios de prueba:</p>
          <p>Mozo: <span className="text-neutral-200">mozo@kurokaze.pe</span></p>
          <p>Cocinero: <span className="text-neutral-200">cocina@kurokaze.pe</span></p>
          <p>Cajero: <span className="text-neutral-200">caja@kurokaze.pe</span></p>
          <p>Admin: <span className="text-neutral-200">admin@kurokaze.pe</span></p>
        </div>
      </div>
    </div>
  );
}