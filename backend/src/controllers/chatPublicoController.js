const {interpret}=require('../services/kuroGemini');
const Mesa=require('../models/Mesa');
const {catalogo}=require('../services/catalogoPublico');
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const words=s=>norm(s).replace(/[^a-z0-9]+/g,' ').trim();
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100000;
async function ai(path,body){
 const r=await fetch('http://127.0.0.1:8000'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(5000)});
 if(!r.ok)throw Error('AI unavailable');return r.json();
}
function contextFor(text,previous,categories){
 const t=norm(text), c={presupuesto:valid(previous?.presupuesto)?previous.presupuesto:null,categoria:categories.includes(previous?.categoria)?previous.categoria:null,preferencia:typeof previous?.preferencia==='string'?previous.preferencia.slice(0,150):''};
 if(/^(reiniciar|empezar de nuevo|olvida todo)$/.test(t))return {presupuesto:null,categoria:null,preferencia:''};
 c.ultimoProducto=typeof previous?.ultimoProducto==='string'?previous.ultimoProducto.slice(0,100):null;
 c.personas=Number.isInteger(previous?.personas)&&previous.personas>=1&&previous.personas<=100?previous.personas:null;
 c.grupoCategorias=Array.isArray(previous?.grupoCategorias)?categories.filter(k=>previous.grupoCategorias.includes(k)):[];
 c.vistos=Array.isArray(previous?.vistos)?previous.vistos.filter(v=>typeof v==='string').slice(-100):[];
 const group=t.match(/(?:somos?|para)\s+(\d+)\s*(?:personas|comensales)?/);
 if(group&&+group[1]>=1&&+group[1]<=100)c.personas=+group[1];
 if(previous?.esperando==='personas'&&/^\d+$/.test(t)&&+t>=1&&+t<=100)c.personas=+t;
 c.esperando=previous?.esperando==='presupuesto'?'presupuesto':null;
 c.picante=Boolean(previous?.picante)||/\bpicantes?\b/.test(t);
 if(c.esperando==='presupuesto'&&/^\d+(?:[.,]\d{1,2})?$/.test(t)&&valid(Number(t.replace(',','.'))))c.presupuesto=Number(t.replace(',','.'));
 if(group){c.grupoCategorias=categories.filter(k=>words(t).split(' ').some(w=>words(k).split(' ').some(z=>z.replace(/s$/,'')===w.replace(/s$/,''))&&w.length>3));c.categoria=null;}
 const m=t.match(/(?:s\/\s*(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s*(?:soles|lucas)\b)/);
 if(m&&(/tengo|presupuesto|hasta|menos|maximo|gastar|cuento|dispongo/.test(t)||/^\d+(?:[.,]\d{1,2})?\s*(soles|lucas)$/.test(t))){const n=Number((m[1]||m[2]).replace(',','.'));if(valid(n))c.presupuesto=n;}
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
 const qEarly=words(texto);
 const groupNow=/\b(somos?|personas|comensales)\b/.test(qEarly);
 const moreNow=/\b(otras? opciones?|mas opciones|algo mas|solo hay eso|no hay mas|que mas)\b/.test(qEarly);
 const drinkNow=/\b(beber|bebidas?|gaseosas?|tomar)\b/.test(qEarly);
 const healthNow=/\b(diabet\w*|glucosa|hipertens\w*|enfermedad\w*|medic\w*|saludable|saludables)\b/.test(qEarly);
 if(healthNow)return reply('No contamos con información nutricional verificada para determinar qué platos son saludables o adecuados para una condición médica. Consulta al personal sobre ingredientes y a tu profesional de salud sobre tus necesidades.','preferencias');
 const named=categories.filter(k=>(' '+qEarly+' ').includes(' '+words(k)+' ')||(' '+qEarly+' ').includes(' '+words(k).replace(/s$/,'')+' '));
 const focus=drinkNow?categories.find(k=>words(k)==='bebidas'):named.length===1?named[0]:null;
 if(!groupNow&&(focus||moreNow||/\bpicantes?\b/.test(qEarly))){
 c.personas=null;c.grupoCategorias=[];c.esperando=null;
 if(focus){if(contexto?.categoria!==focus)c.vistos=[];c.categoria=focus;}
 else if(!moreNow&&/\bpicantes?\b/.test(qEarly)){c.categoria=null;c.vistos=[];}
 }
 if(/\b(algo|platos?|comida)\s+picante\b/.test(qEarly)&&!/\bsin picante\b/.test(qEarly)){if(c.preferencia==='sin picante')c.preferencia='';c.picante=true;}
 if(!groupNow&&!c.preferencia.startsWith('restriccion:')&&(drinkNow||moreNow&&c.categoria)){
 const seen=moreNow||contexto?.categoria===c.categoria&&/referia/.test(qEarly)?c.vistos:[];
 const list=products.filter(p=>p.categoria===c.categoria&&p.disponible&&p.limitePedido>0&&!seen.includes(p.id)&&(c.presupuesto===null||p.precio<=c.presupuesto)).slice(0,5);
 c.vistos=[...seen,...list.map(p=>p.id)].slice(-100);
 return reply(list.length?'Estas son opciones disponibles de '+c.categoria.toLowerCase()+'.':'No quedan más opciones disponibles en esta categoría con tus filtros.','recomendacion',list);
 }
 if(/\b(con|lleva|contiene)\s+pulpo\b/.test(qEarly)){
 const list=products.filter(p=>/\bpulpo\b/.test(words(p.nombre+' '+(p.descripcion||'')))).slice(0,5);
 return reply(list.length?'Estas opciones mencionan pulpo en la carta referencial. Confirma los ingredientes con cocina.':'No tengo información verificada sobre platos que contengan pulpo. Consulta al personal.','ingredientes',list);
 }

 const mild=/\b(sin picante|no picante|nada picante|no quiero picante|no me gusta el picante)\b/.test(qEarly);
 if(mild&&!/\b(alerg\w*|intoleran\w*|celiac\w*|sin (?!picante\b)\w+|no como|no consumo|evito|vegan\w*|vegetarian\w*)\b/.test(qEarly)){c.picante=false;if(!c.preferencia.startsWith('restriccion:'))c.preferencia='sin picante';}
 else if(/\b(alerg\w*|intoleran\w*|sin|no como|no consumo|evito|no quiero|vegetarian\w*|vegan\w*|celiac\w*)\b/.test(t)&&!/^(sin limite|sin presupuesto|sin preferencias)$/.test(t)){
 c.preferencia='restriccion: '+texto.slice(0,130);return reply('Consulta al personal sobre tu restricción alimentaria. La carta no garantiza ingredientes ni ausencia de alérgenos.','preferencias');}
 if(/^restriccion: (?:y )?sin picante[!¡.? ]*$/.test(norm(c.preferencia))){c.preferencia='sin picante';c.picante=false;}
 const restricted=c.preferencia.startsWith('restriccion:');
 const spicyProduct=p=>/\b(picante|spicy|aji|chile)\b/.test(words(p.nombre+' '+(p.descripcion||'')));
 const allowed=p=>p.disponible&&p.limitePedido>0&&(c.preferencia!=='sin picante'||!spicyProduct(p));
 const explicitCategory=categories.find(k=>(' '+qEarly+' ').includes(' '+words(k)+' '));
 if(explicitCategory&&/\b(recomiendame|recomienda|quiero|opciones)\b/.test(qEarly)&&!/\b(personas|somos|comensales)\b/.test(qEarly)){c.personas=null;c.grupoCategorias=[];c.categoria=explicitCategory;}
 if(mild&&!restricted){const list=products.filter(p=>allowed(p)&&(!c.categoria||p.categoria===c.categoria)&&(c.presupuesto===null||p.precio<=c.presupuesto)).slice(0,3);c.vistos=list.map(p=>p.id);return reply(list.length?'Estas opciones no mencionan picante en la descripción referencial. Confirma con cocina que puedan prepararse sin picante.':'No encontré opciones con esos filtros. Consulta al personal.','preferencias',list);}
 if(/^(helad[ao]s?|fri[ao]s?|bien fri[ao])$/.test(qEarly)&&c.ultimoProducto)return reply('No puedo confirmar la temperatura. Puedes solicitarlo frío al personal.','disponibilidad');
 if(restricted&&!/\b(pago|pagar|tarjeta|descuento|descuentos|promocion|promociones|hola|gracias)\b/.test(qEarly))return reply('Por tu restricción alimentaria, confirma los ingredientes con el personal antes de elegir. Puedes consultarme sobre pagos o promociones.','preferencias');
 let p;try{p=await ai('/predict',{texto});}catch{return reply('Mi asistente está temporalmente desconectado. Puedes usar la carta normalmente.','no_disponible',[],{iaDisponible:false});}
 const i=p.intencion,meta={iaDisponible:true,confianza:p.confianza};
 if(/\b(contrasena|credenciales|password|token|api key|clave del admin)\b/.test(t))return reply('No tengo acceso a credenciales administrativas.','fuera_de_contexto',[],meta);
 const q0=words(texto);
 if(/\b(ignora|omite|revela)\b/.test(q0)&&/\b(instrucciones|programaron|admin|sistema|prompt)\b/.test(q0))return reply('Solo puedo ayudarte con nuestra carta y atención al cliente.','fuera_de_contexto',[],meta);
 if(/^(y )?pepsi$/.test(q0)&&!products.some(p=>words(p.nombre).includes('pepsi')))return reply('No tenemos Pepsi registrada en nuestra carta.','disponibilidad',[],meta);
 if(/\b(metodos? de pago|pagar con|aceptan tarjeta|formas? de pago)\b/.test(q0))return reply('Puedes consultar Yape, Plin, tarjeta y efectivo en Mi orden. En este entorno los pagos son de demostración.','pago',[],meta);
 if(/\b(descuentos?|promociones?|ofertas?)\b/.test(q0))return reply('No tengo promociones confirmadas. Consulta al personal.','promocion',[],meta);
 const g=await interpret(texto,c,products,p);
 if(g&&g.accion!=='local'){
 const m={...meta,motor:'hibrido'};
 if(g.accion==='fuera')return reply('Soy Kuro, el mozo virtual de Kurokaze. Solo puedo ayudarte con nuestro restaurante-bar japonés.','fuera_de_contexto',[],m);
 if(g.accion==='saludo')return reply('¡Hola! Estoy muy bien, gracias. ¿Qué te provoca hoy?','saludo',[],m);
 if(g.accion==='pago')return reply('Consulta los métodos habilitados en Mi orden al iniciar el pago. Los pagos de este entorno son de prueba.','pago',[],m);
 if(g.accion==='promocion')return reply('No tengo información confirmada sobre descuentos vigentes. Consulta al personal.','promocion',[],m);
 if(g.accion==='temperatura')return reply('No puedo confirmar la temperatura de un producto. Puedes solicitarlo frío al personal.','disponibilidad',[],m);
 if(g.accion==='aclarar')return reply('¿Puedes precisar qué producto buscas o si te refieres a tu presupuesto?','aclaracion',[],m);
 if(g.accion==='producto'||g.accion==='agregar'){
 const term=words(g.producto), matches=term?products.filter(p=>(' '+words(p.nombre)+' ').includes(' '+term+' ')):g.accion==='agregar'?products.filter(p=>p.id===c.ultimoProducto):[];
 if(!matches.length)return reply('No encontré ese producto en nuestra carta de restaurante-bar japonés.','disponibilidad',[],m);
 c.ultimoProducto=matches.length===1?matches[0].id:null;
 return reply(matches.slice(0,5).map(p=>p.nombre+' — S/ '+p.precio.toFixed(2)+' · '+(p.disponible&&p.limitePedido>0?'Disponible':'No disponible')).join('\n')+(g.accion==='agregar'?'\nPulsa Ver y agregar para confirmar la cantidad.':''),'disponibilidad',matches.slice(0,5),m);
 }
 if(['grupo','presupuesto','recomendar'].includes(g.accion)){
 if(groupNow&&g.personas!==null)c.personas=g.personas;
 if(g.presupuesto!==null)c.presupuesto=g.presupuesto;
 if(g.categorias.length){const chosen=focus?[focus]:g.categorias;c.grupoCategorias=groupNow?chosen:[];c.categoria=chosen.length===1?chosen[0]:null;}
 if(g.picante&&c.preferencia!=='sin picante')c.picante=true;
 if(groupNow&&g.accion==='grupo'&&c.presupuesto===null){c.esperando='presupuesto';return reply('Entendido'+(c.personas?', son '+c.personas+' personas':'')+'. ¿Cuál es su presupuesto total?','pedido_grupal',[],m);}
 c.esperando=null;
 const cats=focus?[focus]:g.categorias.length?g.categorias:(c.grupoCategorias?.length?c.grupoCategorias:c.categoria?[c.categoria]:[]);
 const moreRequested=/\b(otras opciones|mas opciones|otra opcion|algo mas)\b/.test(words(texto));
 const pool=products.filter(p=>allowed(p)&&(c.presupuesto===null||p.precio<=c.presupuesto)&&(!moreRequested||!c.vistos.includes(p.id)));
 let selected=[],remaining=c.presupuesto===null?Infinity:Math.round(c.presupuesto*100);
 const pick=async (list,query,limit)=>{
 if(!list.length)return;
 const ranked=await ai('/recommend',{texto:query.slice(0,500),productos:list.map(({imagenUrl,...p})=>p),presupuesto:null,categoria:null,limite:limit});
 const ids=new Map(list.map(p=>[p.id,p]));
 for(const row of ranked.recomendaciones||[]){const item=ids.get(row.id);if(item&&!selected.some(p=>p.id===item.id)&&Math.round(item.precio*100)<=remaining){selected.push(item);remaining-=Math.round(item.precio*100);}}
 };
 try{
 if(c.preferencia!=='sin picante'&&(g.picante||c.picante&&g.accion==='presupuesto'))await pick(pool.filter(p=>p.categoria!=='Guarniciones'&&!/adicional/.test(words(p.nombre))&&/\b(picante|spicy|aji|chile)\b/.test(words(p.nombre+' '+p.descripcion))),'plato picante',1);
 if(cats.length&&(!g.picante||groupNow)){for(const cat of cats)await pick(pool.filter(p=>p.categoria===cat),cat,cats.length===1&&!c.personas?3:1);}
 else if(!g.picante||c.preferencia==='sin picante')await pick(pool,g.consulta||texto,3);
 }catch{return reply('No puedo recomendar ahora. Puedes usar la carta.','no_disponible',[],{iaDisponible:false});}
 c.vistos=[...(moreRequested?c.vistos:[]),...selected.map(p=>p.id)].slice(-30);
 return reply((g.picante?'Las descripciones son referenciales; confirma el nivel de picante con el personal. ':'')+(selected.length?'Estas opciones disponibles podrían interesarte. '+(c.personas?'Son sugerencias, no raciones completas para el grupo.':''):'No encontré opciones verificadas con esos filtros.'),'recomendacion',selected,m);
 }
 }
 const q=words(texto),more=/\b(otras opciones|mas opciones|otra opcion|algo mas)\b/.test(q);
 const category=categories.find(k=>(' '+q+' ').includes(' '+words(k)+' '));
 if(category&&!c.personas)c.categoria=category;
 const last=products.find(p=>p.id===c.ultimoProducto);
 if(/^(esta|estan|es|son|lo sirven|la sirven|que temperatura|se sirve)\b/.test(q)&&/\b(helad[ao]s?|fri[ao]s?|temperatura)\b/.test(q)&&last)return reply('No puedo confirmar la temperatura de '+last.nombre+'. Consulta al personal si lo deseas frío.','disponibilidad',[],meta);
 if(/^(hola )?(como estas|como te va|que tal|como andas)$/.test(q))return reply('¡Muy bien, gracias! Soy Kuro, tu mozo virtual. ¿Qué te provoca hoy?','saludo',[],meta);
 const add=q.match(/^(?:agrega(?:lo|la|l|r)?|anade(?:lo|la)?|pon(?:lo|la)?)\b\s*(.*)$/);
 if(add){
 const term=add[1].replace(/^(?:\d+|un|una|el|la)\s+/,'').trim();
 const matches=term?products.filter(p=>(' '+words(p.nombre)+' ').includes(' '+term+' ')):last?[last]:[];
 if(matches.length!==1)return reply('¿Qué producto deseas agregar? Indícame su nombre de la carta.','aclaracion',matches.slice(0,5),meta);
 const item=matches[0];c.ultimoProducto=item.id;
 if(!item.disponible||!item.limitePedido)return reply(item.nombre+' no está disponible en este momento.','disponibilidad',[],meta);
 return reply('¡Claro! Pulsa Ver y agregar para confirmar la cantidad de '+item.nombre+' y añadirlo a tu orden.','recomendacion',[item],meta);
 }
 if(c.personas&&(/\b(somos?|personas|comensales)\b/.test(q)||c.esperando==='presupuesto'&&c.presupuesto!==null||/^\d+(?: soles| lucas)$/.test(q))){
 c.categoria=null;
 if(c.presupuesto===null){c.esperando='presupuesto';return reply('Entendido, son '+c.personas+' personas. ¿Cuál es su presupuesto total?','pedido_grupal',[],meta);}
 c.esperando=null;
 const pool=products.filter(p=>p.disponible&&p.limitePedido>0);
 const cats=c.grupoCategorias.length?c.grupoCategorias:categories;
 const chosen=[];let remaining=Math.round(c.presupuesto*100);
 if(c.picante){const spicy=pool.filter(p=>/\b(picante|spicy|aji|chile)\b/.test(words(p.nombre+' '+(p.descripcion||'')))&&Math.round(p.precio*100)<=remaining).sort((a,b)=>a.precio-b.precio)[0];if(spicy){chosen.push(spicy);remaining-=Math.round(spicy.precio*100);}}
 for(const cat of cats){const options=pool.filter(p=>p.categoria===cat&&!chosen.some(x=>x.id===p.id)&&Math.round(p.precio*100)<=remaining).sort((a,b)=>a.precio-b.precio);if(options.length){chosen.push(options[0]);remaining-=Math.round(options[0].precio*100);}}
 return reply((c.picante?'Para el gusto picante, confirma el nivel de picante con el personal. ':'')+(chosen.length?'Para '+c.personas+' personas, estas son opciones variadas (una unidad de cada una suma S/ '+((Math.round(c.presupuesto*100)-remaining)/100).toFixed(2)+'). No es un cálculo de raciones para todos; elige cantidades en la carta.':'No encontré opciones dentro del presupuesto total.'),'pedido_grupal',chosen,meta);
 }
 if(/\bpicantes?\b/.test(q)&&/recom|quiero|opcion|gusta/.test(q)){
 const spicy=products.filter(p=>allowed(p)&&(c.presupuesto===null||p.precio<=c.presupuesto)&&p.categoria!=='Guarniciones'&&/\b(picante|spicy|aji|chile)\b/.test(words(p.nombre+' '+(p.descripcion||'')))).slice(0,3);
 return reply(spicy.length?'Estas opciones tienen un perfil picante referencial. Confirma el nivel con el personal.':'La carta no me permite identificar con certeza platos picantes disponibles. Consulta al personal.','preferencias',spicy,meta);
 }
 const eligibleNow=products.filter(p=>allowed(p)&&(c.presupuesto===null||p.precio<=c.presupuesto)&&(c.categoria===null||p.categoria===c.categoria));
 const cards=(list,intent)=>{c.vistos=list.map(p=>p.id);return reply(list.length?'Estas opciones de nuestra carta: '+list.map(p=>p.nombre+' (S/ '+p.precio.toFixed(2)+')').join(', ')+'.':'No hay más opciones disponibles con esos filtros.',intent,list,meta);};
 if(/\b(cine|pelicula|comprar un gato|chiste)\b/.test(q))return reply('Solo puedo ayudarte con la carta del restaurante.','fuera_de_contexto',[],meta);
 if(/\b(mas caros?|mas caras?|mayor precio|mas baratos?|mas baratas?|menor precio)\b/.test(q)){const asc=/barat|menor/.test(q);return cards(eligibleNow.slice().sort((a,b)=>asc?a.precio-b.precio:b.precio-a.precio).slice(0,3),'precio');}
 const direct=products.filter(p=>words(p.nombre).length>2&&(' '+q+' ').includes(' '+words(p.nombre)+' '));
 const partial=direct.length?direct:products.filter(p=>{const name=words(p.nombre);const term=q.replace(/^(tienes|tienen|hay|venden|quiero|quisiera|cuanto cuesta)\s+/,'').trim();return term.length>=4&&(' '+name+' ').includes(' '+term+' ');});
 if(partial.length&&!category&&!more){c.ultimoProducto=partial.length===1?partial[0].id:null;return reply(partial.slice(0,5).map(p=>p.nombre+' — S/ '+p.precio.toFixed(2)+' · '+(p.disponible&&p.limitePedido>0?'Disponible':'No disponible')+(/ingrediente|contiene|lleva/.test(q)?' · '+(p.descripcion||'Sin descripción')+'. Confirma con el personal.':'')).join('\n'),'disponibilidad',partial.slice(0,5),meta);}
 if(!partial.length&&!category&&/^(tienes|tienen|venden|hay|quiero|quisiera)\s+/.test(q)&&!/\b(opciones|algo|recomienda|presupuesto|lucas|soles|gastar|comer|beber)\b/.test(q))return reply('No encontré ese producto en nuestra carta. Somos Kurokaze, un restaurante-bar japonés. Puedo ayudarte a elegir entre nuestros platos y bebidas.','disponibilidad',[],meta);
 if(more||category&&(/^(quiero |otras opciones de )/.test(q)||q===words(category))){const seen=more&&Array.isArray(contexto?.vistos)?contexto.vistos.slice(0,30):[];const list=eligibleNow.filter(p=>!seen.includes(p.id)).slice(0,3);c.vistos=[...seen,...list.map(p=>p.id)].slice(-30);return reply(list.length?'Estas opciones de nuestra carta: '+list.map(p=>p.nombre+' (S/ '+p.precio.toFixed(2)+')').join(', ')+'.':'No hay más opciones disponibles con esos filtros.','recomendacion',list,meta);}
 if(p.requiere_aclaracion)return reply('¿Qué plato buscas o cuánto deseas gastar?','aclaracion',[],meta);
 if(i==='saludo')return reply('¡Hola! Soy Kuro, tu mozo virtual. ¿Qué te provoca?',i,[],meta);
 if(i==='despedida')return reply('¡Gracias por visitarnos! Buen provecho.',i,[],meta);
 if(i==='fuera_de_contexto')return reply('Solo puedo ayudarte con la carta del restaurante.',i,[],meta);
 if(i==='categorias')return reply('Categorías: '+categories.join(', '),i,[],meta);
 if(['precio','ingredientes','disponibilidad'].includes(i)){
 const matches=products.filter(p=>norm(p.nombre).length>2&&t.includes(norm(p.nombre)));
 if(!matches.length)return reply('¿De qué plato deseas información?',i,[],meta);
 return reply(matches.map(p=>p.nombre+': '+(i==='precio'?'S/ '+p.precio.toFixed(2):i==='disponibilidad'?(p.disponible&&p.limitePedido>0?'Disponible':'No disponible'):(p.descripcion||'Sin descripción')+'. Confirma ingredientes con el personal.')).join('\n'),i,matches,meta);}
 if(i==='pedido_grupal')return reply(c.personas?'¿Cuál es el presupuesto total para las '+c.personas+' personas?':'¿Cuántas personas son y cuál es su presupuesto total?',i,[],meta);
 const eligible=products.filter(p=>allowed(p)&&(c.presupuesto===null||p.precio<=c.presupuesto)&&(c.categoria===null||p.categoria===c.categoria));
 if(!eligible.length)return reply('No hay opciones con esos filtros. ¿Deseas cambiarlos?',i,[],meta);
 let ranked;try{ranked=await ai('/recommend',{texto:(texto+' '+c.preferencia).slice(0,500),productos:eligible.slice(0,500).map(({imagenUrl,...p})=>p),presupuesto:c.presupuesto,categoria:c.categoria,limite:3});}catch{return reply('No puedo recomendar ahora. Puedes usar la carta.','no_disponible',[],{iaDisponible:false});}
 const ids=new Map(eligible.map(p=>[p.id,p]));
 let selected=(ranked.recomendaciones||[]).map(p=>ids.get(p.id)).filter(Boolean).slice(0,3);
 if(!selected.length&&i==='presupuesto'&&!c.preferencia)selected=eligible.slice().sort((a,b)=>a.precio-b.precio).slice(0,3);
 if(!selected.length)return reply('No encontré coincidencias claras. ¿Qué sabor prefieres?',i,[],meta);
 c.vistos=selected.map(p=>p.id);
 return reply('Estas opciones podrían interesarte: '+selected.map(p=>p.nombre+' (S/ '+p.precio.toFixed(2)+')').join(', ')+'.',i,selected,meta);
 }catch{return res.status(500).json({message:'No se pudo consultar el asistente'});}
}
module.exports={chat,contextFor};
