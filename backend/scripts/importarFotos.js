require('dotenv').config({path:require('node:path').join(__dirname,'../.env')});
const mongoose=require('mongoose');
const Producto=require('../src/models/Producto');
const rows=require('../src/config/fotosCatalogo.json');
async function main(){
 const apply=process.argv.includes('--aplicar');
 if(!process.env.MONGO_URI)throw Error('Falta MONGO_URI');
 const ready=rows.filter(r=>r.imagenUrl&&r.fuente);
 for(const r of ready){if(r.imagenUrl==='/productos/'+r.archivo&&/^\d{3}-[a-z0-9-]+\.webp$/.test(r.archivo)){if(!require('node:fs').existsSync(require('node:path').join(__dirname,'../../frontend/public/productos',r.archivo)))throw Error('Falta archivo: '+r.archivo);continue;}const u=new URL(r.imagenUrl);if(u.protocol!=='https:'||u.username||u.password)throw Error('URL HTTPS inválida: '+r.nombre);}
 if(new Set(rows.map(r=>r.nombre)).size!==rows.length)throw Error('Nombres duplicados');
 await mongoose.connect(process.env.MONGO_URI);
 let matched=0,updated=0;
 for(const r of ready){
 const p=await Producto.findOne({nombre:r.nombre,categoria:r.categoria}).lean();
 if(!p)continue;matched++;
 if(p.imagenUrl?.trim())continue;
 if(apply){const result=await Producto.updateOne({_id:p._id,updatedAt:p.updatedAt},{$set:{imagenUrl:r.imagenUrl}},{runValidators:true});updated+=result.modifiedCount;}
 }
 console.log({total:rows.length,conFuente:ready.length,pendientes:rows.length-ready.length,coincidencias:matched,actualizados:updated,modo:apply?'aplicar':'vista previa'});
}
main().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());
