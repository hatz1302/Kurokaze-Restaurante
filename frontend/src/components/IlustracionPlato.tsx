import type { ReactNode } from 'react';
export function IlustracionPlato({categoria}:{categoria:string}){
 const drink=/bebida/i.test(categoria),dessert=/postre/i.test(categoria),sushi=/sushi|maki/i.test(categoria),ramen=/ramen/i.test(categoria);
 let art:ReactNode;
 if(drink)art=<><path d="M100 45h120l-15 125h-90z" fill="#c78b48" stroke="#f5dfb1" strokeWidth="4"/><path d="M170 45l25-30" stroke="#f5dfb1" strokeWidth="6"/><circle cx="210" cy="48" r="22" fill="#e9b955"/></>;
 else if(dessert)art=<><path d="M90 145l65-90 85 90v25H90z" fill="#e7b76c"/><path d="M90 145l65-90 85 90z" fill="#fff1d3"/><circle cx="155" cy="57" r="9" fill="#b84f49"/></>;
 else if(sushi)art=<>{[105,160,215].map((x,i)=><g key={x}><rect x={x-25} y="85" width="50" height="65" rx="13" fill="#354a39"/><ellipse cx={x} cy="85" rx="25" ry="20" fill="#fff0d0"/><circle cx={x} cy="85" r="10" fill={i===1?'#83a66a':'#d87a55'}/></g>)}</>;
 else art=<><ellipse cx="160" cy="105" rx="100" ry="44" fill="#f3d6a0"/><ellipse cx="160" cy="105" rx="87" ry="33" fill="#b87943"/>{[0,1,2,3,4].map(i=><path key={i} d={'M90 '+(90+i*8)+'q35 -22 70 0t70 0'} fill="none" stroke={ramen?'#f5d88b':'#f2e4c6'} strokeWidth="5"/>)}<path d="M60 105q15 75 100 75t100-75q-100 55-200 0" fill="#a44836"/><path d="M200 70l65-45M211 77l65-45" stroke="#e8c779" strokeWidth="5"/></>;
 return <svg viewBox="0 0 320 210" className="w-full h-full object-cover" role="img" aria-label={'Ilustración referencial de '+categoria}><rect width="320" height="210" fill="#28241e"/><circle cx="160" cy="105" r="91" fill="#393126" stroke="#9d7941"/>{art}<text x="160" y="200" textAnchor="middle" fontSize="10" fill="#e8c779" letterSpacing="2">ILUSTRACIÓN REFERENCIAL</text></svg>;
}
