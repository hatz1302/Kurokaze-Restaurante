import { useState, type FormEvent } from 'react';
import { Bot, MessageCircle, Send, X } from 'lucide-react';

const API_URL = 'http://localhost:4000/api';

interface MensajeChat {
  id: string;
  autor: 'bot' | 'usuario';
  texto: string;
}

const SUGERENCIAS = [
  'Estado de mesas',
  'Productos del menú',
  'Órdenes activas',
  'Roles del staff',
];

export function ChatBotWidget() {
  const [abierto, setAbierto] = useState(false);
  const [input, setInput] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [mensajes, setMensajes] = useState<MensajeChat[]>([
    {
      id: 'bienvenida',
      autor: 'bot',
      texto: '¡Hola! Soy el asistente de Kurokaze. ¿En qué te ayudo hoy?',
    },
  ]);

  const enviarConsulta = async (textoDirecto?: string) => {
    const contenido = (textoDirecto ?? input).trim();
    if (!contenido || enviando) return;

    const msgUsuario: MensajeChat = {
      id: `${Date.now()}-u`,
      autor: 'usuario',
      texto: contenido,
    };

    setMensajes((prev) => [...prev, msgUsuario]);
    if (!textoDirecto) setInput('');
    setEnviando(true);

    try {
      const res = await fetch(`${API_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mensaje: contenido }),
      });

      const data = await res.json();
      const textoBot = res.ok
        ? data.respuesta || 'Listo.'
        : data.message || 'No pude responder en este momento.';

      setMensajes((prev) => [
        ...prev,
        { id: `${Date.now()}-b`, autor: 'bot', texto: textoBot },
      ]);
    } catch {
      setMensajes((prev) => [
        ...prev,
        {
          id: `${Date.now()}-err`,
          autor: 'bot',
          texto: 'No se pudo conectar con el servidor de Kurokaze.',
        },
      ]);
    } finally {
      setEnviando(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void enviarConsulta();
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 text-left">
      {abierto && (
        <div className="mb-3 w-80 sm:w-96 rounded-2xl border border-amber-400/25 bg-neutral-950/95 text-neutral-100 shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-neutral-900 border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-400">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-amber-300 leading-tight">
                  Kurokaze Assistant
                </p>
                <p className="text-[11px] text-neutral-400">Asistente operativo</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAbierto(false)}
              aria-label="Cerrar chat"
              className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto p-3.5 space-y-2.5 text-xs sm:text-sm">
            {mensajes.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${
                  msg.autor === 'usuario' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2 leading-relaxed ${
                    msg.autor === 'usuario'
                      ? 'bg-amber-500 text-neutral-950 font-medium'
                      : 'bg-neutral-900 border border-white/10 text-neutral-200'
                  }`}
                >
                  {msg.texto}
                </div>
              </div>
            ))}
            {enviando && (
              <div className="text-xs text-neutral-400 italic">Escribiendo...</div>
            )}
          </div>

          <div className="px-3.5 pb-2 flex flex-wrap gap-1.5">
            {SUGERENCIAS.map((sug) => (
              <button
                key={sug}
                type="button"
                onClick={() => void enviarConsulta(sug)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-white/5 hover:bg-amber-500/20 border border-white/10 hover:border-amber-400/40 text-neutral-300 hover:text-amber-300 transition cursor-pointer"
              >
                {sug}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 p-3 border-t border-white/10 bg-neutral-900/60"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Escribe tu consulta..."
              className="flex-1 rounded-xl bg-neutral-950 border border-white/10 px-3 py-2 text-xs sm:text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              disabled={enviando || !input.trim()}
              aria-label="Enviar mensaje"
              className="p-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-neutral-950 transition cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setAbierto((prev) => !prev)}
        className="ml-auto flex items-center gap-2 rounded-full bg-amber-500 hover:bg-amber-400 text-neutral-950 font-semibold px-4 py-3 text-sm shadow-lg shadow-amber-500/20 transition cursor-pointer"
      >
        <MessageCircle className="w-5 h-5" />
        <span>{abierto ? 'Ocultar Chat' : 'Asistente'}</span>
      </button>
    </div>
  );
}