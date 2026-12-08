const Mesa=require('../models/Mesa');
const {catalogo}=require('../services/catalogoPublico');
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100000;
async function ai(path,body){
 const r=await fetch('http://127.0.0.1:8000'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(5000)});
 if(!r.ok)throw Error('AI unavailable');return r.json();
}
function contextFor(text,previous,categories){
 const t=norm(text), c={presupuesto:valid(previous?.presupuesto)?previous.presupuesto:null,categoria:categories.includes(previous?.categoria)?previous.categoria:null,preferencia:typeof previous?.preferencia==='string'?previous.preferencia.slice(0,150):''};
 if(/^(reiniciar|empezar de nuevo|olvida todo)$/.test(t))return {presupuesto:null,categoria:null,preferencia:''};
 const m=t.match(/(?:s\/\s*(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s*(?:soles|lucas)\b)/);
 if(m&&/tengo|presupuesto|hasta|menos|maximo|gastar|cuento|dispongo/.test(t)){const n=Number((m[1]||m[2]).replace(',','.'));if(valid(n))c.presupuesto=n;}
 if(/sin limite|sin presupuesto/.test(t))c.presupuesto=null;
 if(/cualquier categoria|cualquier plato/.test(t))c.categoria=null;
 else {const cat=categories.find(k=>norm(k).length>2&&t.includes(norm(k)));if(cat)c.categoria=cat;}
 if(!c.preferencia.startsWith('restriccion:')&&/^(me gusta|prefiero|me provoca|quiero algo con)\b/.test(t))c.preferencia=text.slice(0,150);
 if(c.preferencia.startsWith('restriccion:')===false&&/sin preferencias|cualquier sabor/.test(t))c.preferencia='';
 return c;
}
async function chat(req,res){
 res.set('Cache-Control','no-store');
 const {qrId}=req.params,{texto,contexto}=req.body||{};
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(qrId))return res.status(404).json({message:'QR inválido'});
 if(typeof texto!=='string'||!texto.trim()||texto.length>500||(contexto!=null&&(typeof contexto!=='object'||Array.isArray(contexto))))return res.status(400).json({message:'Consulta inválida'});
 try{
 if(!await Mesa.exists({qrId,activo:{$ne:false}}))return res.status(404).json({message:'Mesa no disponible'});
 const products=await catalogo(),categories=[...new Set(products.map(p=>p.categoria))],c=contextFor(texto,contexto,categories),t=norm(texto);
 const reply=(respuesta,intencion='aclaracion',productos=[],extra={})=>res.json({respuesta,intencion,productos,contexto:c,...extra});
 if(/^(reiniciar|empezar de nuevo|olvida todo)$/.test(t))return reply('Empecemos de nuevo. ¿Qué te provoca?');
 if(/\b(alerg\w*|intoleran\w*|sin|no como|no consumo|evito|no quiero|vegetarian\w*|vegan\w*|celiac\w*)\b/.test(t)&&!/^(sin limite|sin presupuesto|sin preferencias)$/.test(t)){
 c.preferencia='restriccion: '+texto.slice(0,130);return reply('Consulta al personal sobre tu restricción alimentaria. La carta no garantiza ingredientes ni ausencia de alérgenos.','preferencias');}
 if(c.preferencia.startsWith('restriccion:'))return reply('Confirma tu restricción con el personal antes de elegir.','preferencias');
 let p;try{p=await ai('/predict',{texto});}catch{return reply('Mi asistente está temporalmente desconectado. Puedes usar la carta normalmente.','no_disponible',[],{iaDisponible:false});}
 const i=p.intencion,meta={iaDisponible:true,confianza:p.confianza};
 if(p.requiere_aclaracion)return reply('¿Qué plato buscas o cuánto deseas gastar?','aclaracion',[],meta);
 if(i==='saludo')return reply('¡Hola! Soy Kuro, tu mozo virtual. ¿Qué te provoca?',i,[],meta);
 if(i==='despedida')return reply('¡Gracias por visitarnos! Buen provecho.',i,[],meta);
 if(i==='fuera_de_contexto')return reply('Solo puedo ayudarte con la carta del restaurante.',i,[],meta);
 if(i==='categorias')return reply('Categorías: '+categories.join(', '),i,[],meta);
 if(['precio','ingredientes','disponibilidad'].includes(i)){
 const matches=products.filter(p=>norm(p.nombre).length>2&&t.includes(norm(p.nombre)));
 if(!matches.length)return reply('¿De qué plato deseas información?',i,[],meta);
 return reply(matches.map(p=>p.nombre+': '+(i==='precio'?'S/ '+p.precio.toFixed(2):i==='disponibilidad'?(p.disponible&&p.limitePedido>0?'Disponible':'No disponible'):(p.descripcion||'Sin descripción')+'. Confirma ingredientes con el personal.')).join('\n'),i,matches,meta);}
 if(i==='pedido_grupal')return reply('¿Cuántas personas son? Por ahora puedo recomendar platos individuales, no calcular raciones grupales.',i,[],meta);
 const eligible=products.filter(p=>p.disponible&&p.limitePedido>0&&(c.presupuesto===null||p.precio<=c.presupuesto)&&(c.categoria===null||p.categoria===c.categoria));
 if(!eligible.length)return reply('No hay opciones con esos filtros. ¿Deseas cambiarlos?',i,[],meta);
 let ranked;try{ranked=await ai('/recommend',{texto:(texto+' '+c.preferencia).slice(0,500),productos:eligible.slice(0,500).map(({imagenUrl,...p})=>p),presupuesto:c.presupuesto,categoria:c.categoria,limite:3});}catch{return reply('No puedo recomendar ahora. Puedes usar la carta.','no_disponible',[],{iaDisponible:false});}
 const ids=new Map(eligible.map(p=>[p.id,p]));
 let selected=(ranked.recomendaciones||[]).map(p=>ids.get(p.id)).filter(Boolean).slice(0,3);
 if(!selected.length&&i==='presupuesto'&&!c.preferencia)selected=eligible.slice().sort((a,b)=>a.precio-b.precio).slice(0,3);
 if(!selected.length)return reply('No encontré coincidencias claras. ¿Qué sabor prefieres?',i,[],meta);
 return reply('Estas opciones podrían interesarte: '+selected.map(p=>p.nombre+' (S/ '+p.precio.toFixed(2)+')').join(', ')+'.',i,selected,meta);
 }catch{return res.status(500).json({message:'No se pudo consultar el asistente'});}
}
module.exports={chat,contextFor};
