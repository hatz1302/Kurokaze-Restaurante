import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Download } from 'lucide-react';

export function MesaQRModal({ mesa, cerrar }: { mesa: { codigo: string; qrId: string; activo?: boolean }; cerrar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [imagen, setImagen] = useState('');
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const base = (import.meta.env.VITE_PUBLIC_URL || window.location.origin).replace(/\/+$/, '');
  const enlace = base + '/carta/' + encodeURIComponent(mesa.qrId);
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);
  useEffect(() => {
    let vigente = true;
    QRCode.toDataURL(enlace, { width: 1000, margin: 4, errorCorrectionLevel: 'M' })
      .then(url => { if (vigente) setImagen(url); })
      .catch(() => { if (vigente) setError('No se pudo generar el QR'); });
    return () => { vigente = false; };
  }, [enlace]);
  async function copiar() {
    try { await navigator.clipboard.writeText(enlace); setAviso('Enlace copiado'); }
    catch { setAviso('Selecciona y copia el enlace manualmente.'); }
  }
  return <dialog ref={ref} aria-labelledby="qr-titulo" onCancel={e=>{e.preventDefault();cerrar();}} className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-amber-400/30 bg-neutral-900 p-6 text-neutral-100 backdrop:bg-black/70">
    <h2 id="qr-titulo" className="text-xl font-semibold text-amber-200 mb-4">Código QR · {mesa.codigo}</h2>
    <div className="mx-auto max-w-64 rounded-xl bg-white p-3 text-center text-neutral-950">
      <p className="font-bold tracking-widest">KUROKAZE</p>
      {imagen ? <img src={imagen} alt={'Código QR de mesa '+mesa.codigo} className="w-full"/> : <p className="p-6 text-sm">{error||'Generando QR...'}</p>}
      <p className="font-bold">MESA {mesa.codigo}</p><p className="text-xs">Escanea para acceder a nuestra carta</p>
    </div>
    {mesa.activo===false&&<p className="mt-3 text-sm text-amber-300">Mesa inactiva.</p>}
    <label className="block mt-4 text-sm">Enlace de la carta<input readOnly value={enlace} onFocus={e=>e.target.select()} className="mt-1 w-full rounded-lg border border-white/20 bg-neutral-950 p-2 text-xs"/></label>
    <p className="text-xs text-neutral-400 mt-2">Para probar desde un celular, configura VITE_PUBLIC_URL con una dirección accesible en la red. La carta completa se implementará en una fase posterior.</p>
    <div className="flex flex-wrap gap-2 mt-4">
      <button type="button" onClick={()=>void copiar()} className="flex items-center gap-2 rounded-lg border border-white/20 p-3 text-sm"><Copy size={16}/> Copiar enlace</button>
      {imagen&&<a href={imagen} download={'KUROKAZE-'+mesa.codigo+'-QR.png'} className="flex items-center gap-2 rounded-lg bg-amber-400 text-neutral-950 font-semibold p-3 text-sm"><Download size={16}/> Descargar PNG</a>}
    </div>
    <p role="status" className="text-sm text-emerald-300 mt-2">{aviso}</p>
    <button type="button" onClick={cerrar} className="mt-3 w-full rounded-lg border border-white/20 p-3">Cerrar</button>
  </dialog>;
}
