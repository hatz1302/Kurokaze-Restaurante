require('dotenv').config({path:require('node:path').join(__dirname,'../.env')});
const mongoose=require('mongoose');
const Producto=require('../src/models/Producto');
const data=require('../src/config/catalogoAcademico.json');
async function main(){
 if(!process.env.MONGO_URI)throw Error('Configura MONGO_URI en backend/.env');
 const apply=process.argv.includes('--aplicar');
 await mongoose.connect(process.env.MONGO_URI);
 const rows=await Producto.find().lean();
 let matched=0,changes=0;
 for(const p of rows){
 const entry=Object.hasOwn(data,p.nombre)?data[p.nombre]:null;
 if(!entry||entry.categoria!==p.categoria)continue;
 matched++;
 const set={};
 if(!p.descripcion?.trim())set.descripcion=entry.descripcion;
 if(p.costoAcademico==null)set.costoAcademico=Math.round(p.precio*0.4*100)/100;
 if(!Object.keys(set).length)continue;
 changes++;
 if(apply)await Producto.updateOne({_id:p._id,updatedAt:p.updatedAt},{$set:set},{runValidators:true});
 }
 console.log(JSON.stringify({modo:apply?'aplicar':'vista previa',total:rows.length,coincidencias:matched,productosConCambios:changes,costo:'Supuesto académico: 40% del precio; no es costo real'},null,2));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());
