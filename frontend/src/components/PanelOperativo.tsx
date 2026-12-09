import { ComprobanteQR, type DatosComprobanteQR } from './ComprobanteQR';
import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { io, type Socket } from 'socket.io-client';
import {
  Bell,
  ChefHat,
  CreditCard,
  Flame,
  LogOut,
  Plus,
  Minus,
  Send,
  CheckCircle2,
  Receipt,
  UtensilsCrossed,
  Printer,
  Ban,
  Users,
  LayoutDashboard,
  Armchair,
} from 'lucide-react';
import type { ItemOrden, Mesa, MetodoPago, Orden, Producto } from '../types/kurokaze';
import { LEYENDA_MESAS, obtenerEstiloMesa } from '../utils/mesaColores';
import { limpiarSesion, obtenerToken, obtenerUsuario } from '../utils/sesion';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:4000';
const METODOS_PAGO: MetodoPago[] = ['Efectivo', 'Tarjeta', 'Yape', 'Plin'];

const money = (v: number) =>
  v.toLocaleString('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
  });

const normalizarSeccion = (prod: Producto): string => {
  const cat = (prod.categoria || '').trim();
  if (cat) {
    if (cat.toLowerCase().includes('ramen')) return 'Ramen';
    if (cat.toLowerCase().includes('sushi') || cat.toLowerCase().includes('maki')) return 'Sushi & Makis';
    if (cat.toLowerCase().includes('bebida')) return 'Bebidas';
    if (cat.toLowerCase().includes('postre')) return 'Postres';
    if (cat.toLowerCase().includes('entrada')) return 'Entradas';
    return cat;
  }

  const n = prod.nombre.toLowerCase();
  if (n.includes('ramen')) return 'Ramen';
  if (n.includes('maki') || n.includes('nigiri') || n.includes('sushi')) return 'Sushi & Makis';
  if (n.includes('tiradito')) return 'Tiraditos';
  if (n.includes('poke')) return 'Pokes';
  if (n.includes('alita')) return 'Alitas';
  if (
    n.includes('gyoza') ||
    n.includes('edamame') ||
    n.includes('yakitori') ||
    n.includes('karaage') ||
    n.includes('taco') ||
    n.includes('tartar') ||
    n.includes('misoshiru')
  ) {
    return 'Entradas';
  }
  if (
    n.includes('te') ||
    n.includes('té') ||
    n.includes('matcha') ||
    n.includes('ocha') ||
    n.includes('mugicha') ||
    n.includes('soda') ||
    n.includes('jarra') ||
    n.includes('limonada') ||
    n.includes('kola') ||
    n.includes('agua') ||
    n.includes('sake') ||
    n.includes('cerveza') ||
    n.includes('ramune')
  ) {
    return 'Bebidas';
  }
  if (n.includes('mochi') || n.includes('cheesecake')) return 'Postres';
  if (n.includes('adicional') || n.includes('arroz') || n.includes('fideo') || n.includes('ensalada')) {
    return 'Guarniciones';
  }
  return 'Fondos';
};

interface PanelOperativoProps {
  vista: 'mesas' | 'cocina' | 'caja' | 'admin';
}

type SolicitudEfectivo = {id:string;mesa:string;items:{nombre:string;cantidad:number;nota?:string}[];totalCentimos:number;venceEn:string};
function CopiaQR({id,token}:{id:string;token:string}){
 const [datos,setDatos]=useState<DatosComprobanteQR|null>(null);
 const [error,setError]=useState('');
 const [cargando,setCargando]=useState(false);
 async function cargar(){
  setCargando(true);setError('');
  try{const r=await fetch(API_URL+'/pagos-qr/comprobantes/'+encodeURIComponent(id),{headers:{Authorization:'Bearer '+token},cache:'no-store'});if(!r.ok)throw Error('No se pudo recuperar el comprobante');setDatos(await r.json());}catch{setError('No se pudo recuperar el comprobante');}finally{setCargando(false);}
 }
 return <div className="mt-2">{datos?<ComprobanteQR datos={datos}/>:<button type="button" disabled={cargando} onClick={()=>void cargar()} className="rounded-lg border border-white/20 px-3 py-2">{cargando?'Cargando…':'Consultar copia'}</button>}{error&&<p role="alert">{error}</p>}</div>;
}
function PagosEfectivo({token}:{token:string}){
 const [pagos,setPagos]=useState<SolicitudEfectivo[]>([]);
 const [error,setError]=useState('');
 const [seleccion,setSeleccion]=useState<string|null>(null);
 const [ocupado,setOcupado]=useState(false);
 const bloqueo=useRef(false);
 const cargar=useCallback(async(signal?:AbortSignal)=>{
  try{
   const r=await fetch(API_URL+'/pagos-qr/efectivo',{headers:{Authorization:'Bearer '+token},cache:'no-store',signal});
   if(!r.ok)throw Error('No se pudieron consultar las solicitudes');
   const datos=await r.json();if(!signal?.aborted){setPagos(datos);setError('');}
  }catch(e){if(!signal?.aborted)setError(e instanceof Error?e.message:'Error de conexión');}
 },[token]);
 useEffect(()=>{
  const c=new AbortController();let timer:number;
  async function consultar(){await cargar(c.signal);if(!c.signal.aborted)timer=window.setTimeout(consultar,5000);}
  void consultar();return()=>{c.abort();window.clearTimeout(timer);};
 },[cargar]);
 async function confirmar(id:string){
  if(bloqueo.current)return;bloqueo.current=true;setOcupado(true);
  try{
   const r=await fetch(API_URL+'/pagos-qr/efectivo/'+id+'/confirmar',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({recibido:true})});
   const d=await r.json();if(!r.ok||d.estado!=='CONFIRMADO')throw Error(d.message||'El pago no fue confirmado');
   setSeleccion(null);await cargar();
  }catch(e){setError(e instanceof Error?e.message:'No se pudo confirmar');}
  finally{bloqueo.current=false;setOcupado(false);}
 }
 return <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 sm:p-5 space-y-4 print:hidden">
  <div className="flex flex-wrap justify-between items-center gap-3"><div><h3 className="font-bold">Pagos QR en efectivo</h3><p className="text-sm text-neutral-400">Operaciones de prueba · Actualización cada 5 segundos</p></div><span className="rounded-full bg-[var(--kuro-gold)]/15 text-amber-300 px-3 py-1">{pagos.length} pendientes</span></div>
  {error&&<p role="alert" className="text-amber-300 text-sm">{error}</p>}
  {!pagos.length&&<p className="text-sm text-neutral-400">No hay solicitudes pendientes.</p>}
  <div className="grid gap-3 lg:grid-cols-2">{pagos.map(p=><article key={p.id} className="rounded-xl border border-white/10 p-4 space-y-3 min-w-0">
   <div className="flex flex-wrap justify-between gap-2"><strong>Mesa {p.mesa}</strong><strong>{money(p.totalCentimos/100)}</strong></div>
   <p className="text-xs text-neutral-400">Vence a las {new Date(p.venceEn).toLocaleTimeString('es-PE')}</p>
   <div className="space-y-2 border-y border-white/10 py-3">{p.items.map((i,j)=><div key={j} className="break-words"><p>{i.cantidad} × {i.nombre}</p>{i.nota&&<p className="text-xs text-neutral-400">{i.nota}</p>}</div>)}</div>
   {seleccion===p.id?<div className="space-y-3"><p>¿Confirmas la recepción de {money(p.totalCentimos/100)} en efectivo de prueba?</p><button disabled={ocupado} onClick={()=>void confirmar(p.id)} className="w-full rounded-xl bg-emerald-700 px-4 py-3 text-white">Sí, confirmar recepción</button><button disabled={ocupado} onClick={()=>setSeleccion(null)} className="w-full rounded-xl border border-white/10 px-4 py-2">Volver</button></div>:<button disabled={ocupado||!!error} onClick={()=>setSeleccion(p.id)} className="w-full rounded-xl bg-[var(--kuro-gold)] px-4 py-3 !text-stone-900 font-bold">Confirmar pago recibido</button>}
  </article>)}</div>
 </section>;
}

export function PanelOperativo({ vista }: PanelOperativoProps) {
  const navigate = useNavigate();
  const token = obtenerToken();
  const usuario = obtenerUsuario();
  const rol = usuario?.rol;

  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [ordenes, setOrdenes] = useState<Orden[]>([]);
  const [pisoActivo, setPisoActivo] = useState<number | 'TODOS'>('TODOS');
  const [seccionCarta, setSeccionCarta] = useState<string>('TODOS');
  const [seccionDisponibilidad, setSeccionDisponibilidad] = useState<string>('TODOS');
  const [mesaSeleccionadaCodigo, setMesaSeleccionadaCodigo] = useState<string | null>(null);
  const [mesaPendiente, setMesaPendiente] = useState<Mesa | null>(null);
  const [comensales, setComensales] = useState(1);
  const [abriendo, setAbriendo] = useState(false);
  const [errorApertura, setErrorApertura] = useState('');
  const dialogComensales = useRef<HTMLDialogElement>(null);
  const [ordenCajaId, setOrdenCajaId] = useState<string | null>(null);
  const [metodoPago, setMetodoPago] = useState<MetodoPago>(METODOS_PAGO[0]);
  const [montoRecibido, setMontoRecibido] = useState<string>('');
  const [tipoBoleta, setTipoBoleta] = useState<'SIMPLE' | 'DNI' | 'FACTURA'>('SIMPLE');
  const [dniCliente, setDniCliente] = useState<string>('');
  const [direccionFiscal,setDireccionFiscal]=useState('');
  const [nombreCliente, setNombreCliente] = useState<string>('');
  const [boletaEmitida, setBoletaEmitida] = useState<Orden | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogComensales.current;
    if (mesaPendiente && dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, [mesaPendiente]);

  const mostrarAviso = useCallback((msg: string) => {
    setAviso(msg);
    setTimeout(() => setAviso(null), 4000);
  }, []);

  const authHeaders = useMemo(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token ?? ''}`,
    }),
    [token]
  );

  const cerrarSesion = useCallback(() => {
    limpiarSesion();
    navigate('/login', { replace: true });
  }, [navigate]);

  const cargarTodo = useCallback(async (jwtToken: string) => {
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${jwtToken}`,
    };

    try {
      const [resMesas, resProds, resOrds] = await Promise.all([
        fetch(`${API_URL}/mesas`, { headers }),
        fetch(`${API_URL}/productos`, { headers }),
        fetch(`${API_URL}/ordenes`, { headers }),
      ]);

      if (resMesas.status === 401 || resOrds.status === 401) {
        cerrarSesion();
        return;
      }

      if (resMesas.ok) setMesas(await resMesas.json());
      if (resProds.ok) setProductos(await resProds.json());
      if (resOrds.ok) setOrdenes(await resOrds.json());
    } catch {
      mostrarAviso('No se pudo cargar datos del backend');
    }
  }, [cerrarSesion, mostrarAviso]);

  useEffect(() => {
    if (!token || !rol) return;
    const cargaInicial = setTimeout(() => { void cargarTodo(token); }, 0);

    const socket: Socket = io(SOCKET_URL, { auth: { token } });

    socket.on('connect_error', () => mostrarAviso('No se pudo conectar al servicio en tiempo real'));

    socket.on('orden:cocina', (orden: Orden) => {
      cargarTodo(token);
      if (rol === 'Cocinero' || rol === 'Admin') {
        mostrarAviso(`Nueva comanda en cocina: Mesa ${orden.mesaCodigo} (${orden.codigo})`);
      }
    });

    socket.on('orden:lista', (payload: { mesaCodigo: string; codigo: string }) => {
      cargarTodo(token);
      if (rol === 'Mozo' || rol === 'Admin') {
        mostrarAviso(`¡Pedido LISTO para Mesa ${payload.mesaCodigo} (${payload.codigo})! Pasar a recoger`);
      }
    });

    socket.on('orden:por_cobrar', (orden: Orden) => {
      cargarTodo(token);
      setOrdenCajaId((prev) => prev ?? orden._id);
      if (rol === 'Cajero' || rol === 'Admin') {
        mostrarAviso(`Mesa ${orden.mesaCodigo} pidió cuenta (${money(orden.total)})`);
      }
    });

    socket.on('producto:actualizado', (prod: Producto) => {
      void cargarTodo(token);
      if (prod.disponible === false && (rol === 'Mozo' || rol === 'Admin')) {
        mostrarAviso(`"${prod.nombre}" marcado como AGOTADO en cocina`);
      }
    });

    socket.on('connect', () => cargarTodo(token));
    socket.on('stock:actualizado', () => cargarTodo(token));
    socket.on('orden:actualizada', () => cargarTodo(token));
    socket.on('orden:pagada', () => cargarTodo(token));
    socket.on('mesa:actualizada', () => cargarTodo(token));

    return () => {
      clearTimeout(cargaInicial);
      socket.disconnect();
    };
  }, [token, rol, cargarTodo, mostrarAviso]);

  const seccionesDisponibles = useMemo(() => {
    const ordenPreferido = [
      'Ramen',
      'Sushi & Makis',
      'Tiraditos',
      'Entradas',
      'Fondos',
      'Pokes',
      'Alitas',
      'Bebidas',
      'Guarniciones',
      'Postres',
    ];
    const encontradas = Array.from(new Set(productos.map(normalizarSeccion)));
    encontradas.sort((a, b) => {
      const ia = ordenPreferido.indexOf(a);
      const ib = ordenPreferido.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
    return encontradas;
  }, [productos]);

  const productosCartaFiltrados = useMemo(() => {
    if (seccionCarta === 'TODOS') return productos;
    return productos.filter((p) => normalizarSeccion(p) === seccionCarta);
  }, [productos, seccionCarta]);

  const productosDisponibilidadFiltrados = useMemo(() => {
    if (seccionDisponibilidad === 'TODOS') return productos;
    return productos.filter((p) => normalizarSeccion(p) === seccionDisponibilidad);
  }, [productos, seccionDisponibilidad]);

  const ordenesPorCobrar = useMemo(
    () =>
      ordenes.filter(
        (o) => o.origen !== 'QR' && ['POR_COBRAR', 'LISTO', 'EN_COCINA', 'CREADO'].includes(o.estado) && o.items.length > 0
      ),
    [ordenes]
  );

  const ordenActivaCaja = useMemo(() => {
    if (!ordenesPorCobrar.length) return null;
    return ordenesPorCobrar.find((o) => o._id === ordenCajaId) || ordenesPorCobrar[0];
  }, [ordenesPorCobrar, ordenCajaId]);

  if (!token || !usuario) return null;

  const mesaSeleccionada = mesas.find((m) => m.codigo === mesaSeleccionadaCodigo) || null;
  const anclaMesa = typeof mesaSeleccionada?.ordenActiva === 'string' ? mesaSeleccionada.ordenActiva : mesaSeleccionada?.ordenActiva?._id;
  const grupoMesa = anclaMesa ? ordenes.filter(o => o._id === anclaMesa || o.atencionQR === anclaMesa) : [];
  const tradicionales = grupoMesa.filter(o => o.origen !== 'QR' && !['PAGADO','CANCELADO'].includes(o.estado));
  const pedidosQR = grupoMesa.filter(o => o.origen === 'QR' && !o.cerradoEn && o.estado !== 'CANCELADO');
  const ordenActivaMesa = tradicionales[0] || pedidosQR[0] || null;
  const saldoTradicional = tradicionales.reduce((s,o)=>s+o.total,0);
  const puedeCerrarQR = pedidosQR.length > 0 && tradicionales.length === 0 && pedidosQR.every(o => o.estado === 'LISTO' && !!o.entregadoEn);

  const mesasFiltradas =
    pisoActivo === 'TODOS' ? mesas : mesas.filter((m) => m.piso === pisoActivo);

  const ordenesCocina = ordenes.filter((o) => o.estado === 'EN_COCINA');

  const seleccionarMesa = (mesa: Mesa) => {
    if (!['Mozo', 'Admin'].includes(usuario.rol) || abriendo) return;
    if (mesa.estado === 'Ocupada' || mesa.ordenActiva) { setMesaSeleccionadaCodigo(mesa.codigo); return; }
    setComensales(1); setErrorApertura(''); setMesaPendiente(mesa);
  };

  const abrirMesaYOrden = async (mesaCodigo: string, cantidad?: number, agregarTradicional = false) => {
    if (!['Mozo', 'Admin'].includes(usuario.rol) || abriendo) return;
    setAbriendo(true); setErrorApertura('');
    try {
      const res = await fetch(`${API_URL}/ordenes`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ mesaCodigo, comensales: cantidad, agregarTradicional }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) { cerrarSesion(); return; }
        setErrorApertura(data.message || 'No se pudo abrir la mesa');
        mostrarAviso(data.message || 'No se pudo abrir la mesa');
        return;
      }
      setMesaSeleccionadaCodigo(mesaCodigo);
      setMesaPendiente(null);
      await cargarTodo(token);
    } catch {
      setErrorApertura('Error de conexión al abrir la mesa');
      mostrarAviso('Error de conexión al abrir la mesa');
    } finally { setAbriendo(false); }
  };

  const modificarCantidad = async (orden: Orden, productoId: string, delta: number) => {
    const mapa = new Map<string, number>();
    orden.items.forEach((it) => mapa.set(it.productoId, it.cantidad));
    const siguiente = (mapa.get(productoId) || 0) + delta;
    if (siguiente <= 0) mapa.delete(productoId);
    else mapa.set(productoId, siguiente);

    const itemsPayload = Array.from(mapa.entries()).map(([pid, cantidad]) => ({
      productoId: pid,
      cantidad,
    }));

    try {
      const res = await fetch(`${API_URL}/ordenes/${orden._id}/items`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({ items: itemsPayload }),
      });
      const data = await res.json();
      if (!res.ok) {
        mostrarAviso(data.message || 'No se pudo actualizar la orden');
        return;
      }
      await cargarTodo(token);
    } catch {
      mostrarAviso('Error de conexión al actualizar ítems');
    }
  };

  const enviarOrdenACocina = async (ordenId: string) => {
    try {
      const res = await fetch(`${API_URL}/ordenes/${ordenId}/cocina`, {
        method: 'PATCH',
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) {
        mostrarAviso(data.message || 'No se pudo enviar a cocina');
        return;
      }
      mostrarAviso('Orden enviada a cocina/barra');
      await cargarTodo(token);
    } catch {
      mostrarAviso('Error de conexión al enviar a cocina');
    }
  };

  const gestionarQR = async (ordenId: string, accion: 'entregar' | 'cerrar') => {
    if (accion === 'cerrar' && !window.confirm('¿Los clientes ya se retiraron y la mesa está desocupada?')) return;
    try {
      const res = await fetch(`${API_URL}/ordenes/${ordenId}/qr/${accion}`, {
        method: 'PATCH', headers: authHeaders,
        body: JSON.stringify(accion === 'cerrar' ? { mesaDesocupada: true } : {}),
      });
      const data = await res.json();
      if (!res.ok) { mostrarAviso(data.message || 'No se pudo actualizar la atención'); return; }
      if (accion === 'cerrar') setMesaSeleccionadaCodigo(null);
      mostrarAviso(accion === 'cerrar' ? 'Mesa liberada' : 'Entrega confirmada');
      await cargarTodo(token);
    } catch { mostrarAviso('Error de conexión; actualiza y vuelve a intentar'); }
  };

  const pedirCuenta = async (ordenId: string) => {
    try {
      const res = await fetch(`${API_URL}/ordenes/${ordenId}/pedir-cuenta`, {
        method: 'PATCH',
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) {
        mostrarAviso(data.message || 'No se pudo solicitar la cuenta');
        return;
      }
      setOrdenCajaId(ordenId);
      mostrarAviso('Cuenta solicitada a Caja');
      await cargarTodo(token);
    } catch {
      mostrarAviso('Error de conexión al pedir cuenta');
    }
  };

  const cancelarYLiberarMesa = async (ordenId: string) => {
    try {
      const res = await fetch(`${API_URL}/ordenes/${ordenId}/cancelar`, {
        method: 'PATCH',
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) {
        mostrarAviso(data.message || 'No se pudo cancelar la orden');
        return;
      }
      setMesaSeleccionadaCodigo(null);
      mostrarAviso('Orden cancelada y mesa liberada');
      await cargarTodo(token);
    } catch {
      mostrarAviso('Error de conexión al cancelar la orden');
    }
  };

  const marcarListaEnCocina = async (ordenId: string) => {
    try {
      const res = await fetch(`${API_URL}/ordenes/${ordenId}/listo`, {
        method: 'PATCH',
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) {
        mostrarAviso(data.message || 'No se pudo marcar como lista');
        return;
      }
      mostrarAviso('Pedido marcado como LISTO');
      await cargarTodo(token);
    } catch {
      mostrarAviso('Error de conexión al marcar pedido listo');
    }
  };

  const toggleAgotado = async (prod: Producto) => {
    const nuevoEstado = prod.disponible === false ? true : false;
    try {
      const res = await fetch(`${API_URL}/productos/${prod._id}/disponibilidad`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ disponible: nuevoEstado }),
      });
      const data = await res.json();
      if (!res.ok) {
        mostrarAviso(data.message || `No se pudo cambiar disponibilidad de "${prod.nombre}"`);
        return;
      }
      setProductos((prev) => prev.map((p) => (p._id === prod._id ? data : p)));
      mostrarAviso(
        `"${prod.nombre}" marcado como ${nuevoEstado ? 'DISPONIBLE' : 'AGOTADO'}`
      );
      await cargarTodo(token);
    } catch {
      mostrarAviso('Error de conexión al actualizar disponibilidad');
    }
  };

  const cobrarOrden = async (orden: Orden) => {
    const dniLimpio = dniCliente.trim();
    if(tipoBoleta==='FACTURA'&&(!/^\d{11}$/.test(dniLimpio)||!nombreCliente.trim()||!direccionFiscal.trim())){mostrarAviso('Ingresa RUC, razón social y dirección fiscal');return;}
    if(tipoBoleta==='DNI'&&!nombreCliente.trim()){mostrarAviso('Ingresa el nombre completo');return;}

    if (tipoBoleta === 'DNI' && !/^\d{8}$/.test(dniLimpio)) {
      mostrarAviso('Ingresa un DNI válido de 8 dígitos para emitir boleta con DNI');
      return;
    }

    let recibido: number | undefined = undefined;
    if (metodoPago === 'Efectivo') {
      if (!montoRecibido.trim()) {
        mostrarAviso('El monto recibido en efectivo es obligatorio antes de cobrar');
        return;
      }
      recibido = Number(montoRecibido);
      if (Number.isNaN(recibido) || recibido < orden.total) {
        mostrarAviso(`El efectivo ingresado debe ser al menos ${money(orden.total)}`);
        return;
      }
    }

    try {
      const res = await fetch(`${API_URL}/ordenes/${orden._id}/pagar`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          metodo: metodoPago,
          montoRecibido: recibido,
          liberarMesa: true,
          cliente: {
            tipo:tipoBoleta,
            ruc:tipoBoleta==='FACTURA'?dniLimpio:'',
            direccion:tipoBoleta==='FACTURA'?direccionFiscal.trim():'',
            dni: tipoBoleta === 'DNI' ? dniLimpio : '',
            nombre: tipoBoleta !== 'SIMPLE' ? nombreCliente.trim() : '',
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        mostrarAviso(data.message || 'Error al cobrar');
        return;
      }

      setBoletaEmitida(data.orden);
      setMontoRecibido('');
      setDniCliente('');
      setNombreCliente('');setDireccionFiscal('');setTipoBoleta('SIMPLE');
      setOrdenCajaId(null);
      if (mesaSeleccionadaCodigo === orden.mesaCodigo) {
        setMesaSeleccionadaCodigo(null);
      }
      mostrarAviso(`Cobrado con ${metodoPago} · Comprobante: ${data.comprobante}`);
      await cargarTodo(token);
    } catch {
      mostrarAviso('Error de conexión al procesar el pago');
    }
  };

  const mostrarMesas = vista === 'mesas' || vista === 'admin';
  const mostrarCocina = vista === 'cocina' || vista === 'admin';
  const mostrarCaja = vista === 'caja' || vista === 'admin';

  const totalVendidoHoy = ordenes
    .filter((o) => o.estado === 'PAGADO' && o.origen !== 'QR')
    .reduce((acc, o) => acc + o.total, 0);

  const efectivoNum = Number(montoRecibido);
  const vueltoEstimado =
    ordenActivaCaja && metodoPago === 'Efectivo' && !Number.isNaN(efectivoNum) && efectivoNum >= ordenActivaCaja.total
      ? Number((efectivoNum - ordenActivaCaja.total).toFixed(2))
      : 0;

  return (
    <div className="kuro-staff kuro-interactions min-h-screen bg-neutral-950 text-neutral-100 text-left">
      <header className="border-b border-white/10 bg-neutral-900/80 backdrop-blur sticky top-0 z-20 print:hidden">
        <div className="max-w-[1600px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[var(--kuro-gold)]/15 border border-amber-400/30 text-[var(--kuro-gold)]">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <span className="font-jp-sub block text-[10px] tracking-[0.3em] text-[var(--kuro-gold)]/90 font-semibold leading-none">
                黒風 · クロカゼ
              </span>
              <span className="font-japonesa block font-semibold tracking-[0.14em] text-lg sm:text-xl text-[var(--kuro-gold)] leading-tight">
                KUROKAZE
              </span>
              <span className="block text-[11px] text-neutral-400 leading-tight">
                {vista === 'admin' ? 'Operación del restaurante' : vista === 'mesas' ? 'Servicio de salón' : vista === 'cocina' ? 'Estación de cocina' : 'Estación de caja'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm">
            {(vista === 'cocina' || vista === 'admin') && <Link to="/cocina/stock" className="px-3 py-2 rounded-lg border border-amber-400/40 text-amber-300">Disponibilidad de platos</Link>}
            {vista === 'admin' && (
              <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-semibold">
                Ventas hoy: {money(totalVendidoHoy)}
              </span>
            )}
            <span className="px-3 py-1 rounded-full bg-[var(--kuro-gold)]/15 border border-amber-400/30 text-amber-300 text-xs font-medium">
              {usuario.nombre} · {usuario.rol}
            </span>
            <button
              onClick={cerrarSesion}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Salir
            </button>
          </div>
        </div>
      </header>

      {usuario.rol === 'Admin' && <nav aria-label="Navegación administrativa" className="max-w-[1600px] mx-auto px-4 pt-4 flex flex-wrap gap-2 print:hidden">{([{to:"/admin",label:"Dashboard",icon:LayoutDashboard},{to:"/admin/operativo",label:"Operación",icon:UtensilsCrossed},{to:"/mesas",label:"Mozo",icon:Armchair},{to:"/cocina",label:"Cocina",icon:ChefHat},{to:"/caja",label:"Caja",icon:CreditCard}]).map(({to,label,icon:Icon})=><Link key={to} to={to} aria-current={to===(vista==="admin"?"/admin/operativo":"/"+vista)?"page":undefined} className={"inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm "+(to===(vista==="admin"?"/admin/operativo":"/"+vista)?"border-[var(--kuro-gold)] text-[var(--kuro-gold)]":"border-white/10 text-neutral-300 hover:bg-white/5")}><Icon size={16}/>{label}</Link>)}</nav>}
      {aviso && (
        <div className="max-w-7xl mx-auto px-4 pt-4 print:hidden">
          <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-sm text-emerald-200 flex items-center gap-2">
            <Bell className="w-4 h-4 shrink-0 text-emerald-300" />
            <span>{aviso}</span>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {mostrarMesas && (
          <section className={`${mostrarCocina || mostrarCaja ? "lg:col-span-7" : "lg:col-span-12"} space-y-4 print:hidden`}>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold text-base flex items-center gap-2">
                  <UtensilsCrossed className="w-4 h-4 text-[var(--kuro-gold)]" /> Mesas y Zonas
                </h2>
                <div className="flex items-center gap-1.5">
                  {(['TODOS', 1, 2, 3] as const).map((p) => (
                    <button
                      key={String(p)}
                      onClick={() => setPisoActivo(p)}
                      className={`px-2.5 py-1 rounded-lg text-xs border transition cursor-pointer ${
                        pisoActivo === p
                          ? 'bg-[var(--kuro-gold)] text-neutral-950 font-semibold border-amber-400'
                          : 'bg-white/5 text-neutral-300 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      {p === 'TODOS' ? 'Todos' : p === 3 ? 'Barra' : `Piso ${p}`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1 border-t border-white/10 text-xs text-neutral-300">
                {LEYENDA_MESAS.map((item) => (
                  <div key={item.etiqueta} className="inline-flex items-center gap-1.5">
                    <span className={`w-3 h-3 rounded-full ${item.clasePunto}`} />
                    <span>{item.etiqueta}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {mesasFiltradas.map((mesa) => {
                const ordenDeMesa = ordenes.find(
                  (o) => o.mesaCodigo === mesa.codigo && !['PAGADO', 'CANCELADO'].includes(o.estado)
                );
                const estilo = obtenerEstiloMesa(mesa, ordenDeMesa);
                const seleccionada = mesa.codigo === mesaSeleccionadaCodigo;

                return (
                  <button
                    key={mesa._id}
                    disabled={abriendo}
                    onClick={() => seleccionarMesa(mesa)}
                    className={`p-4 rounded-xl border text-left transition cursor-pointer hover:brightness-110 ${estilo.claseTarjeta} ${
                      seleccionada ? 'ring-2 ring-amber-400' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm">{mesa.codigo}</span>
                      <span className={`w-2.5 h-2.5 rounded-full ${estilo.clasePunto}`} />
                    </div>
                    <svg aria-hidden="true" viewBox="0 0 80 48" className="w-16 h-12 mx-auto my-2 opacity-65" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="23" y="13" width="34" height="22" rx="4"/><rect x="31" y="3" width="18" height="6" rx="2"/><rect x="31" y="39" width="18" height="6" rx="2"/>{mesa.capacidad>2&&<><rect x="13" y="17" width="6" height="14" rx="2"/><rect x="61" y="17" width="6" height="14" rx="2"/></>}</svg><div className="text-sm font-medium">{estilo.etiqueta}</div>
                    <div className="flex items-center gap-1.5 text-xs opacity-80 mt-1"><Users size={13} aria-hidden="true"/>{ordenDeMesa ? (ordenDeMesa.comensales == null ? "Comensales sin registrar" : ordenDeMesa.comensales + " / " + mesa.capacidad + " personas") : "Capacidad: " + mesa.capacidad + " personas"}</div>
                    {ordenDeMesa && ordenDeMesa.total > 0 && (
                      <div className="text-xs font-semibold mt-1.5">{money(ordenDeMesa.total)}</div>
                    )}
                  </button>
                );
              })}
            </div>

            {mesaSeleccionada && ordenActivaMesa && ['Mozo', 'Admin'].includes(usuario.rol) && (
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-base">
                      Mesa {mesaSeleccionada.codigo} · {ordenActivaMesa.codigo}
                    </h3>
                    <span className="text-xs text-amber-300">Estado: {ordenActivaMesa.estado}</span>
                    {ordenActivaMesa.origen === 'QR' && <p className="text-xs text-emerald-300">QR · Pago de prueba confirmado · Sin saldo pendiente</p>}
                    <p className="text-xs text-neutral-300">Comensales: {ordenActivaMesa.comensales ?? "Sin registrar"}</p>
                  </div>
                  <span className="font-bold text-base text-[var(--kuro-gold)]">
                    {money(ordenActivaMesa.total)}
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-neutral-400">Carta Kurokaze por secciones:</p>
                    <span className="text-[11px] text-neutral-500">
                      {productosCartaFiltrados.length} ítems
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pb-1">
                    {(['TODOS', ...seccionesDisponibles] as const).map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setSeccionCarta(sec)}
                        className={`px-2.5 py-1 rounded-full text-[11px] border transition cursor-pointer ${
                          seccionCarta === sec
                            ? 'bg-[var(--kuro-gold)] text-neutral-950 font-semibold border-amber-400'
                            : 'bg-neutral-900 text-neutral-300 border-white/10 hover:bg-white/10'
                        }`}
                      >
                        {sec === 'TODOS' ? 'Todas las secciones' : sec}
                      </button>
                    ))}
                  </div>

                  <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                    {productosCartaFiltrados.map((prod) => {
                      const agotado = prod.disponible === false;
                      const seccion = normalizarSeccion(prod);
                      return (
                        <div
                          key={prod._id}
                          className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                            agotado
                              ? 'bg-neutral-900/40 border-rose-500/20 opacity-60'
                              : 'bg-neutral-900/80 border-white/10'
                          }`}
                        >
                          <div>
                            <p className="font-medium text-neutral-100">
                              {prod.nombre}{' '}
                              <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-amber-300/90 border border-white/10">
                                {seccion}
                              </span>
                              {agotado && (
                                <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">
                                  Agotado
                                </span>
                              )}
                            </p>
                            <p className="text-neutral-400">{money(prod.precio)}</p>
                          </div>
                          <button
                            disabled={agotado || ordenActivaMesa.origen === 'QR' || ordenActivaMesa.estado !== 'CREADO'}
                            onClick={() => modificarCantidad(ordenActivaMesa, prod._id, 1)}
                            className="p-1.5 rounded-lg bg-[var(--kuro-gold)] disabled:bg-neutral-700 text-neutral-950 hover:bg-[var(--kuro-gold)] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs text-neutral-400">Detalle de orden:</p>
                  {ordenActivaMesa.items.length === 0 ? (
                    <p className="text-xs text-neutral-500 italic">Sin platos ni bebidas aún.</p>
                  ) : (
                    ordenActivaMesa.items.map((it) => (
                      <div
                        key={it.productoId+'|'+(it.nota||'')}
                        className="flex items-center justify-between text-xs bg-white/[0.03] rounded-xl px-3 py-2"
                      >
                        <span>
                          {it.cantidad}x {it.nombre}{it.nota && <small className="block text-amber-300">Nota: {it.nota}</small>}
                        </span>
                        <div className="flex items-center gap-2">
                          <span>{money(it.cantidad * it.precioUnitario)}</span>
                          <button
                            disabled={ordenActivaMesa.origen === 'QR' || ordenActivaMesa.estado !== 'CREADO'}
                            onClick={() => modificarCantidad(ordenActivaMesa, it.productoId, -1)}
                            className="p-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {ordenActivaMesa.origen !== 'QR' && ordenActivaMesa.items.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      onClick={() => enviarOrdenACocina(ordenActivaMesa._id)}
                      className="py-2.5 rounded-xl bg-[var(--kuro-gold)] hover:bg-[var(--kuro-gold)] text-neutral-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" /> Enviar a Cocina
                    </button>
                    <button
                      onClick={() => pedirCuenta(ordenActivaMesa._id)}
                      className="py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-neutral-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Receipt className="w-3.5 h-3.5" /> Pedir cuenta a Caja
                    </button>
                  </div>
                )}

                {pedidosQR.length > 0 && (
                  <div className="rounded-xl border border-emerald-400/30 p-3 space-y-3">
                    <h4 className="font-semibold text-sm">Pedidos de esta atención ({pedidosQR.length})</h4>
                    {pedidosQR.map(o => <div key={o._id} className="rounded-lg bg-neutral-900 p-3 space-y-2">
                      <div className="flex justify-between gap-2 text-xs"><span>{o.codigo}</span><span className="text-emerald-300">{money(o.total)} · Pagado</span></div>
                      <p className="text-xs text-amber-300">{o.entregadoEn ? 'Entregado' : o.estado === 'LISTO' ? 'Listo para entregar' : 'En preparación'}</p>
                      {o.items.map(i=><div key={i.productoId+'|'+(i.nota||'')} className="text-xs">{i.cantidad}x {i.nombre}{i.nota && <p className="text-amber-300">Nota: {i.nota}</p>}</div>)}
                      {o.estado === 'LISTO' && !o.entregadoEn && <button className="w-full rounded-xl bg-emerald-500 text-neutral-950 py-2" onClick={()=>void gestionarQR(o._id,'entregar')}>Confirmar entrega</button>}
                    </div>)}
                    <p className="text-sm font-semibold">Total digital: {money(pedidosQR.reduce((s,o)=>s+o.total,0))}</p>
                    <p className="text-xs text-emerald-300">Saldo digital: {money(0)}</p>
                    <p className="text-sm text-amber-300">Saldo tradicional: {money(saldoTradicional)}</p>
                    {tradicionales.length === 0 && ordenActivaMesa.origen === 'QR' && grupoMesa.some(o=>o._id===anclaMesa && o.origen==='QR') && <button disabled={abriendo} className="w-full rounded-xl bg-white/10 py-2" onClick={()=>void abrirMesaYOrden(mesaSeleccionada.codigo,undefined,true)}>Agregar consumo tradicional</button>}
                    <button disabled={!puedeCerrarQR} className="w-full rounded-xl bg-[var(--kuro-gold)] text-neutral-950 py-2 disabled:opacity-40" onClick={()=>void gestionarQR(pedidosQR[0]._id,'cerrar')}>Liberar mesa</button>
                    {!puedeCerrarQR && <p className="text-xs text-neutral-400">Entrega todos los pedidos y liquida el saldo tradicional antes de liberar la mesa.</p>}
                  </div>
                )}
                <button
                  disabled={ordenActivaMesa.origen === 'QR'}
                  onClick={() => cancelarYLiberarMesa(ordenActivaMesa._id)}
                  className="w-full py-2 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/15 hover:border-rose-400/40 text-xs text-rose-200 transition cursor-pointer"
                >
                  Cancelar orden y liberar mesa
                </button>
              </div>
            )}
          </section>
        )}

        <section className={`${mostrarMesas ? 'lg:col-span-5' : 'lg:col-span-12'} space-y-4`}>
          {mostrarCocina && (
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 space-y-4 print:hidden">
              <h3 className="font-semibold text-lg flex items-center gap-2">
                <ChefHat className="w-4 h-4 text-[var(--kuro-gold)]" /> Cocina ({ordenesCocina.length} en preparación)
              </h3>

              {ordenesCocina.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 py-8 text-center text-neutral-400"><ChefHat className="mx-auto mb-3 opacity-60" size={28}/><p className="text-sm font-medium text-neutral-200">Cocina al día</p><p className="text-sm mt-1">No hay órdenes pendientes en cocina.</p></div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {ordenesCocina.map((ord) => (
                    <div
                      key={ord._id}
                      className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 space-y-2 text-xs"
                    >
                      <div className="flex justify-between font-semibold">
                        <span>Mesa {ord.mesaCodigo}</span>
                        <span>{ord.codigo}{ord.origen === 'QR' ? ' · QR' : ''}</span>
                      </div>
                      <ul className="space-y-1 text-neutral-200">
                        {ord.items.map((i) => (
                          <li key={i.productoId+'|'+(i.nota||'')}>
                            - {i.cantidad}x {i.nombre}{i.nota && <small className="block text-amber-300">Nota: {i.nota}</small>}
                          </li>
                        ))}
                      </ul>
                      <button
                        onClick={() => marcarListaEnCocina(ord._id)}
                        className="w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Marcar LISTO
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-3 border-t border-white/10 space-y-2">
                <p className="text-xs font-medium text-neutral-300">Disponibilidad de carta por sección:</p>
                <div className="flex flex-wrap gap-1.5">
                  {(['TODOS', ...seccionesDisponibles] as const).map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setSeccionDisponibilidad(sec)}
                      className={`px-3 py-1.5 rounded-lg text-xs border transition cursor-pointer ${
                        seccionDisponibilidad === sec
                          ? 'bg-[var(--kuro-gold)] text-neutral-950 font-semibold border-amber-400'
                          : 'bg-neutral-900 text-neutral-300 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      {sec === 'TODOS' ? 'Todas' : sec}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                  {productosDisponibilidadFiltrados.map((prod) => {
                    const agotado = prod.disponible === false;
                    return (
                      <div
                        key={prod._id}
                        className="flex items-center justify-between rounded-xl bg-neutral-900/80 border border-white/10 px-3 py-2 text-xs"
                      >
                        <span className="truncate pr-2">{prod.nombre}</span>
                        <button
                          type="button"
                          onClick={() => toggleAgotado(prod)}
                          className={`px-2.5 py-1 rounded-lg font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer ${
                            agotado
                              ? 'bg-rose-500/20 text-rose-200 border border-rose-400/40'
                              : 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/30'
                          }`}
                        >
                          <Ban className="w-3 h-3" />
                          {agotado ? 'Agotado' : 'Disponible'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {mostrarCaja && token && (rol==='Cajero'||rol==='Admin') && <PagosEfectivo token={token}/>}
          {mostrarCaja && (
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 space-y-4 print:hidden">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-lg flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[var(--kuro-gold)]" /> Caja y Cobros ({ordenesPorCobrar.length} órdenes)
                </h3>
              </div>

              {ordenesPorCobrar.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 py-8 text-center text-neutral-400"><Receipt className="mx-auto mb-3 opacity-60" size={28}/><p className="text-sm font-medium text-neutral-200">Caja al día</p><p className="text-sm mt-1">No hay órdenes pendientes de cobro.</p></div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {ordenesPorCobrar.map((ord) => {
                      const activa = ordenActivaCaja?._id === ord._id;
                      return (
                        <button
                          key={ord._id}
                          type="button"
                          onClick={() => setOrdenCajaId(ord._id)}
                          className={`px-3 py-1.5 rounded-xl text-xs border transition cursor-pointer ${
                            activa
                              ? 'bg-[var(--kuro-gold)] text-neutral-950 font-semibold border-amber-400'
                              : 'bg-neutral-900 text-neutral-200 border-white/10 hover:bg-white/10'
                          }`}
                        >
                          Mesa {ord.mesaCodigo} · {money(ord.total)} ({ord.estado})
                        </button>
                      );
                    })}
                  </div>

                  {ordenActivaCaja && (
                    <div className="rounded-xl bg-neutral-900/80 border border-white/10 p-3.5 space-y-3 text-xs">
                      <div className="flex items-center justify-between border-b border-white/10 pb-2">
                        <div>
                          <p className="font-bold text-sm text-neutral-100">
                            Mesa {ordenActivaCaja.mesaCodigo} · {ordenActivaCaja.codigo}
                          </p>
                          <span className="text-[11px] text-amber-300">
                            Estado: {ordenActivaCaja.estado}
                          </span>
                        </div>
                        <span className="font-bold text-base text-emerald-400">
                          {money(ordenActivaCaja.total)}
                        </span>
                      </div>

                      <div className="space-y-1">
                        {ordenActivaCaja.items.map((it) => (
                          <div key={it.productoId} className="flex justify-between text-neutral-300">
                            <span>
                              {it.cantidad}x {it.nombre}
                            </span>
                            <span>{money(it.cantidad * it.precioUnitario)}</span>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-1.5 pt-1">
                        <p className="text-[11px] text-neutral-400">Método de pago:</p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          {METODOS_PAGO.map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setMetodoPago(m)}
                              className={`py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                                metodoPago === m
                                  ? 'bg-[var(--kuro-gold)] text-neutral-950 border-amber-400 font-semibold'
                                  : 'bg-neutral-950 text-neutral-300 border-white/10 hover:bg-white/5'
                              }`}
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      </div>

                      {metodoPago === 'Efectivo' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11px] text-neutral-400 mb-1">
                              Efectivo recibido (S/)
                            </label>
                            <input
                              type="number"
                              step="0.10"
                              min={0}
                              value={montoRecibido}
                              onChange={(e) => setMontoRecibido(e.target.value)}
                              placeholder={ordenActivaCaja.total.toFixed(2)}
                              className="w-full rounded-xl bg-neutral-950 border border-white/10 px-3 py-2 text-xs text-neutral-100 focus:outline-none focus:border-amber-400"
                            />
                          </div>
                          <div className="rounded-xl bg-neutral-950 border border-white/10 px-3 py-2 flex flex-col justify-center">
                            <span className="text-[11px] text-neutral-400">Vuelto estimado</span>
                            <span className="font-bold text-emerald-400">{money(vueltoEstimado)}</span>
                          </div>
                        </div>
                      )}

                      <div className="space-y-2 pt-1">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setTipoBoleta('SIMPLE')}
                            className={`flex-1 py-1.5 rounded-lg border text-xs cursor-pointer ${
                              tipoBoleta === 'SIMPLE'
                                ? 'bg-sky-500/20 border-sky-400 text-sky-200 font-semibold'
                                : 'bg-neutral-950 border-white/10 text-neutral-400'
                            }`}
                          >
                            Boleta Simple
                          </button>
                          <button
                            type="button"
                            onClick={() => setTipoBoleta('DNI')}
                            className={`flex-1 py-1.5 rounded-lg border text-xs cursor-pointer ${
                              tipoBoleta === 'DNI'
                                ? 'bg-sky-500/20 border-sky-400 text-sky-200 font-semibold'
                                : 'bg-neutral-950 border-white/10 text-neutral-400'
                            }`}
                          >
                            Con DNI
                          </button>
                          <button type="button" onClick={()=>{setTipoBoleta('FACTURA');setDniCliente('');}} className={'flex-1 py-1.5 rounded-lg border text-xs '+(tipoBoleta==='FACTURA'?'bg-sky-500/20 border-sky-400':'border-white/10')}>Factura</button>
                        </div>

                        {tipoBoleta==='FACTURA'&&<input value={direccionFiscal} maxLength={250} onChange={e=>setDireccionFiscal(e.target.value)} placeholder="Dirección fiscal" className="w-full rounded-xl bg-neutral-950 border border-white/10 p-3 text-xs"/>}
                        {tipoBoleta !== 'SIMPLE' && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              maxLength={tipoBoleta==='FACTURA'?11:8}
                              value={dniCliente}
                              onChange={(e) => setDniCliente(e.target.value.replace(/\D/g, ''))}
                              placeholder={tipoBoleta==='FACTURA'?'RUC (11 dígitos)':'DNI (8 dígitos)'}
                              className="rounded-xl bg-neutral-950 border border-white/10 px-3 py-2 text-xs text-neutral-100 focus:outline-none focus:border-amber-400"
                            />
                            <input
                              type="text"
                              value={nombreCliente}
                              onChange={(e) => setNombreCliente(e.target.value)}
                              maxLength={200}
                              placeholder={tipoBoleta==='FACTURA'?'Razón social':'Nombre completo'}
                              className="rounded-xl bg-neutral-950 border border-white/10 px-3 py-2 text-xs text-neutral-100 focus:outline-none focus:border-amber-400"
                            />
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => cobrarOrden(ordenActivaCaja)}
                        className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-xs transition cursor-pointer"
                      >
                        Cobrar {money(ordenActivaCaja.total)} y emitir boleta
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {mostrarCaja && (() => {
            const hoy = new Date().toLocaleDateString('es-PE');
            const ventasHoy = ordenes.filter((o) => {
              if (o.estado !== 'PAGADO' || o.origen === 'QR') return false;
              const fechaOrd = new Date(o.pago?.pagadoEn || o.createdAt || Date.now()).toLocaleDateString('es-PE');
              return fechaOrd === hoy;
            });

            const totalesPorMetodo: Record<string, number> = {
              Efectivo: 0,
              Yape: 0,
              Plin: 0,
              Tarjeta: 0,
            };

            ventasHoy.forEach((v) => {
              const m = v.pago?.metodo || 'Efectivo';
              totalesPorMetodo[m] = (totalesPorMetodo[m] || 0) + v.total;
            });

            const pruebasQR = ordenes.filter(o => o.origen === 'QR' && o.pagoDigital?.esPrueba && o.pagoDigital.verificadoEn && new Date(o.pagoDigital.verificadoEn).toLocaleDateString('es-PE') === hoy);
            const totalDia = ventasHoy.reduce((acc, v) => acc + v.total, 0);

            return (
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 space-y-3 print:hidden">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-lg">Ventas del Día ({ventasHoy.length} boletas)</h3>
                    <p className="text-[11px] text-neutral-400">Registro persistente de cobros emitidos hoy</p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-bold">
                    Total: {money(totalDia)}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  {(['Efectivo', 'Yape', 'Plin', 'Tarjeta'] as const).map((m) => (
                    <div
                      key={m}
                      className="rounded-xl bg-neutral-900/80 border border-white/10 px-2.5 py-2"
                    >
                      <span className="text-neutral-400 block">{m}</span>
                      <span className="font-semibold text-xl text-neutral-100">{money(totalesPorMetodo[m] || 0)}</span>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-amber-400/30 p-3 space-y-2">
                  <p className="font-semibold text-xs text-amber-300">Pagos QR de prueba ({pruebasQR.length}) · No incluidos en ventas</p>
                  <p className="text-xs">Total simulado: {money(pruebasQR.reduce((s,o)=>s+(o.pagoDigital?.montoCentimos||0)/100,0))}</p>
                  {pruebasQR.map(o=><div key={o._id} className="text-xs border-t border-white/10 pt-2">Mesa {o.mesaCodigo} · {money(o.total)} · {o.cerradoEn?'Cerrado':o.entregadoEn?'Entregado':o.estado} <span className="block text-neutral-400 break-all">{o.pagoDigital?.referencia}</span>{token&&<CopiaQR id={o._id} token={token}/>}</div>)}
                </div>
                {ventasHoy.length === 0 ? (
                  <p className="text-xs text-neutral-400">Aún no hay ventas cobradas hoy.</p>
                ) : (
                  <div className="overflow-x-auto max-h-60 overflow-y-auto rounded-xl border border-white/10">
                    <table className="w-full text-left text-[11px] border-collapse">
                      <thead className="bg-neutral-900 text-neutral-400 sticky top-0">
                        <tr>
                          <th className="py-2 px-2.5">Hora</th>
                          <th className="py-2 px-2.5">Boleta</th>
                          <th className="py-2 px-2.5">Mesa</th>
                          <th className="py-2 px-2.5">Cliente / DNI</th>
                          <th className="py-2 px-2.5">Pago</th>
                          <th className="py-2 px-2.5 text-right">Total</th>
                          <th className="py-2 px-2.5 text-right">Acción</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10 bg-neutral-950/60">
                        {ventasHoy.map((venta) => {
                          const hora = new Date(venta.pago?.pagadoEn || venta.createdAt || Date.now()).toLocaleTimeString('es-PE', {
                            hour: '2-digit',
                            minute: '2-digit',
                          });
                          return (
                            <tr key={venta._id} className="hover:bg-white/[0.03]">
                              <td className="py-2 px-2.5 text-neutral-300 whitespace-nowrap">{hora}</td>
                              <td className="py-2 px-2.5 font-mono text-amber-300 whitespace-nowrap">
                                {venta.pago?.comprobante || venta.codigo}
                              </td>
                              <td className="py-2 px-2.5">{venta.mesaCodigo}</td>
                              <td className="py-2 px-2.5 text-neutral-300">
                                {venta.pago?.clienteRuc ? `${venta.pago.clienteRuc} · ${venta.pago.clienteNombre||''}` : venta.pago?.clienteDni
                                  ? `${venta.pago.clienteDni}${venta.pago.clienteNombre ? ` · ${venta.pago.clienteNombre}` : ''}`
                                  : 'Simple'}
                              </td>
                              <td className="py-2 px-2.5">{venta.pago?.metodo || '-'}</td>
                              <td className="py-2 px-2.5 text-right font-semibold">{money(venta.total)}</td>
                              <td className="py-2 px-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => setBoletaEmitida(venta)}
                                  className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-neutral-100 cursor-pointer"
                                >
                                  Ver comprobante
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })()}

          {boletaEmitida && (
            <div className="rounded-2xl border border-white/20 bg-white text-neutral-950 p-5 space-y-3 text-xs shadow-lg max-w-md mx-auto">
              <div className="text-center border-b border-dashed border-neutral-300 pb-3 space-y-0.5">
                <p className="font-bold text-base tracking-wide">KUROKAZE</p>
                <p className="font-semibold text-[11px]">KUROKAZE RESTAURANTE · BAR S.A.C.</p>
                <p className="text-[11px] text-neutral-600">R.U.C.: 20601234561 · Arequipa, Perú</p>
                <p className="font-bold text-xs pt-1.5">{boletaEmitida.pago?.tipoComprobante==='FACTURA'?'FACTURA':'BOLETA DE VENTA'} · SIN VALIDEZ TRIBUTARIA</p>
                <p className="font-mono font-semibold text-xs">
                  {boletaEmitida.pago?.comprobante || boletaEmitida.codigo}
                </p>
              </div>

              <div className="flex justify-between text-[11px] text-neutral-700 border-b border-dashed border-neutral-300 pb-2">
                <span>
                  Fecha:{' '}
                  {boletaEmitida.pago?.pagadoEn ? new Date(boletaEmitida.pago.pagadoEn).toLocaleDateString('es-PE') : 'No registrada'}
                </span>
                <span>
                  Hora:{' '}
                  {boletaEmitida.pago?.pagadoEn ? new Date(boletaEmitida.pago.pagadoEn).toLocaleTimeString('es-PE') : 'No registrada'}
                </span>
              </div>

              <div className="text-[11px] space-y-0.5 border-b border-dashed border-neutral-300 pb-2">
                <p>
                  <span className="font-semibold">Mesa:</span> {boletaEmitida.mesaCodigo} ·{' '}
                  <span className="font-semibold">Pago:</span> {boletaEmitida.pago?.metodo}
                </p>
                {boletaEmitida.pago?.clienteRuc ? <p>RUC: {boletaEmitida.pago.clienteRuc} · {boletaEmitida.pago.clienteNombre} · {boletaEmitida.pago.clienteDireccion}</p> : boletaEmitida.pago?.clienteDni ? (
                  <p className="font-semibold text-neutral-900">
                    Cliente: {boletaEmitida.pago.clienteNombre || 'Consumidor'} · DNI:{' '}
                    {boletaEmitida.pago.clienteDni}
                  </p>
                ) : (
                  <p className="text-neutral-600">Cliente: Público General (Boleta Simple)</p>
                )}
              </div>

              <div className="space-y-1 border-b border-dashed border-neutral-300 pb-3">
                <div className="grid grid-cols-12 font-semibold text-[11px] text-neutral-600 pb-1">
                  <span className="col-span-6">Descripción</span>
                  <span className="col-span-2 text-center">Cant.</span>
                  <span className="col-span-4 text-right">Subtotal</span>
                </div>
                {boletaEmitida.items.map((it: ItemOrden) => (
                  <div key={it.productoId} className="grid grid-cols-12 text-[11px]">
                    <span className="col-span-6 pr-1">{it.nombre}</span>
                    <span className="col-span-2 text-center">{it.cantidad}</span>
                    <span className="col-span-4 text-right">
                      {money(it.cantidad * it.precioUnitario)}
                    </span>
                  </div>
                ))}
              </div>

              {(() => {
                const total = boletaEmitida.total;
                const gravada = Number((total / 1.18).toFixed(2));
                const igv = Number((total - gravada).toFixed(2));
                return (
                  <div className="space-y-1 text-[11px]">
                    <div className="flex justify-between text-neutral-600">
                      <span>OP. GRAVADA:</span>
                      <span>{money(gravada)}</span>
                    </div>
                    <div className="flex justify-between text-neutral-600">
                      <span>IGV (18%):</span>
                      <span>{money(igv)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-sm pt-1 border-t border-neutral-300">
                      <span>TOTAL:</span>
                      <span>{money(total)}</span>
                    </div>
                    {boletaEmitida.pago?.metodo === 'Efectivo' &&
                      boletaEmitida.pago?.montoRecibido != null && (
                        <>
                          <div className="flex justify-between text-neutral-700 pt-1">
                            <span>Efectivo recibido:</span>
                            <span>{money(boletaEmitida.pago.montoRecibido)}</span>
                          </div>
                          <div className="flex justify-between font-semibold text-emerald-700">
                            <span>Vuelto:</span>
                            <span>{money(boletaEmitida.pago.vuelto || 0)}</span>
                          </div>
                        </>
                      )}
                  </div>
                );
              })()}

              <div className="pt-2 flex gap-2 print:hidden">
                <button
                  onClick={() => window.print()}
                  className="flex-1 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Imprimir comprobante
                </button>
                <button
                  onClick={() => setBoletaEmitida(null)}
                  className="px-3 py-2 rounded-xl border border-neutral-300 text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
      {mesaPendiente && <dialog ref={dialogComensales} aria-labelledby="titulo-comensales" onCancel={e=>{e.preventDefault();if(!abriendo)setMesaPendiente(null);}} className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-amber-400/30 bg-neutral-900 p-6 text-neutral-100 backdrop:bg-black/70">
        <h2 id="titulo-comensales" className="text-xl font-semibold text-[#e1c997]">Abrir mesa {mesaPendiente.codigo}</h2>
        <p className="text-sm text-neutral-400 mt-2">¿Cuántas personas serán atendidas? Capacidad máxima: {mesaPendiente.capacidad}.</p>
        <div className="flex items-center justify-between gap-4 my-6"><button type="button" aria-label="Restar comensal" disabled={comensales<=1||abriendo} onClick={()=>setComensales(v=>v-1)} className="border border-white/20 rounded-xl p-3 disabled:opacity-30"><Minus/></button><div className="text-center"><p className="text-4xl font-semibold text-amber-300">{comensales}</p><p className="text-xs text-neutral-400">Comensales</p></div><button type="button" aria-label="Agregar comensal" disabled={comensales>=mesaPendiente.capacidad||abriendo} onClick={()=>setComensales(v=>v+1)} className="border border-white/20 rounded-xl p-3 disabled:opacity-30"><Plus/></button></div>
        {errorApertura&&<p role="alert" className="text-sm text-rose-300 mb-3">{errorApertura}</p>}
        <div className="flex gap-3"><button type="button" disabled={abriendo} onClick={()=>setMesaPendiente(null)} className="flex-1 border border-white/20 rounded-lg p-3">Cancelar</button><button type="button" disabled={abriendo} onClick={()=>void abrirMesaYOrden(mesaPendiente.codigo,comensales)} className="flex-1 bg-[var(--kuro-gold)] text-neutral-950 font-semibold rounded-lg p-3 disabled:opacity-50">{abriendo?'Abriendo...':'Abrir mesa'}</button></div>
      </dialog>}
    </div>
  );
}