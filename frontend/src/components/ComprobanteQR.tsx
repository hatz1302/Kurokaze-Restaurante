import { useState } from 'react';
export type DatosComprobanteQR={tipo:string;documento:string;nombre:string;direccion:string;numero:string;mesa:string;items:{nombre:string;cantidad:number;precioUnitario:number}[];totalCentimos:number;metodo?:string|null;fecha:string};
const money=(n:number)=>n.toLocaleString('es-PE',{style:'currency',currency:'PEN'});
export function ComprobanteQR({datos}:{datos:DatosComprobanteQR}){
 const [abierto,setAbierto]=useState(false);
 const titulo=datos.tipo==='FACTURA'?'FACTURA':datos.tipo==='DNI'?'BOLETA CON DNI':'BOLETA SIMPLE';
 const total=datos.totalCentimos/100;
 function imprimir(){
  const w=window.open('','_blank','width=600,height=800');
  if(!w){window.alert('Permite ventanas emergentes para imprimir o guardar PDF.');return;}
  w.opener=null;
  const d=w.document;
  d.title=datos.numero;
  const style=d.createElement('style');style.textContent='body{font:14px Arial;max-width:480px;margin:24px auto;padding:16px;color:#111}h1,h2{text-align:center}p{overflow-wrap:anywhere}hr{border:0;border-top:1px dashed #999}';d.head.append(style);
  const add=(tag:string,t:string)=>{const e=d.createElement(tag);e.textContent=t;d.body.append(e);};
  add('h1','KUROKAZE');add('h2',titulo);add('p',datos.numero);add('p','Arequipa, Perú · Emisión académica');add('p',new Date(datos.fecha).toLocaleString('es-PE'));add('p','Mesa '+datos.mesa+' · '+(datos.metodo||'Pago simulado'));
  add('p',datos.nombre||'Público general');if(datos.documento)add('p',(datos.tipo==='FACTURA'?'RUC: ':'DNI: ')+datos.documento);if(datos.direccion)add('p',datos.direccion);
  add('hr','');datos.items.forEach(i=>add('p',i.cantidad+' × '+i.nombre+' · '+money(i.precioUnitario)+' c/u · '+money(i.cantidad*i.precioUnitario)));add('hr','');add('h2','TOTAL: '+money(total));add('p','Pago de prueba · Sin validez tributaria');w.focus();w.print();
 }
 return <div className="space-y-2">
 <button type="button" className="rounded-lg border px-3 py-2 font-semibold" onClick={()=>setAbierto(v=>!v)}>{abierto?'Ocultar comprobante':'Ver comprobante'}</button>
 {abierto&&<article className="rounded-xl bg-white !text-neutral-950 border border-neutral-300 p-4 space-y-3 text-xs max-w-md mx-auto">
 <header className="text-center border-b border-dashed border-neutral-300 pb-3"><p className="font-bold text-lg">KUROKAZE</p><p>Arequipa, Perú · Emisión académica</p><p className="font-bold">{titulo}</p><p className="break-all">{datos.numero}</p></header>
 <p>{new Date(datos.fecha).toLocaleString('es-PE')} · Mesa {datos.mesa} · {datos.metodo}</p><p>{datos.nombre||'Público general'}</p>{datos.documento&&<p>{datos.tipo==='FACTURA'?'RUC':'DNI'}: {datos.documento}</p>}{datos.direccion&&<p>{datos.direccion}</p>}
 <div className="border-y border-dashed border-neutral-300 py-2 space-y-2">{datos.items.map((i,j)=><div key={j} className="flex justify-between gap-2"><span>{i.cantidad} × {i.nombre} ({money(i.precioUnitario)} c/u)</span><strong>{money(i.cantidad*i.precioUnitario)}</strong></div>)}</div>
 <div className="flex justify-between font-bold text-base"><span>TOTAL</span><span>{money(total)}</span></div><p>Pago de prueba · Sin validez tributaria</p>
 <button type="button" onClick={imprimir} className="w-full rounded-lg !bg-neutral-900 !text-white p-3">Imprimir / Guardar PDF</button><p>Selecciona Guardar como PDF en el diálogo de impresión.</p>
 </article>}
 </div>;
}
