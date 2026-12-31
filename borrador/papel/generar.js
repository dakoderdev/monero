// Papel de formulario continuo, calculado píxel por píxel en un canvas 2D (sin librerías).
// No se carga en la app: genera los .webp de esta carpeta, a 3x.
// Una sola luz, desde arriba a la izquierda. Las texturas se repiten sin costura.
const Papel=(()=>{
 const S=3, ROW=48;
 const hash=(x,y,s)=>{let n=(Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,1274126177))|0;n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296};
 const mix=(a,b,t)=>a+(b-a)*t, clamp=t=>t<0?0:t>1?1:t, ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
 // ruido de valor que cierra en los bordes: nx, ny celdas por textura
 function noise(u,v,nx,ny,s){const x=u*nx,y=v*ny,i=Math.floor(x),j=Math.floor(y),f=ss(0,1,x-i),g=ss(0,1,y-j),w=(a,n)=>((a%n)+n)%n;
  return mix(mix(hash(w(i,nx),w(j,ny),s),hash(w(i+1,nx),w(j,ny),s),f),mix(hash(w(i,nx),w(j+1,ny),s),hash(w(i+1,nx),w(j+1,ny),s),f),g)-.5}
 function tile(w,h,px){const c=document.createElement('canvas');c.width=w*S;c.height=h*S;const g=c.getContext('2d'),im=g.createImageData(c.width,c.height),d=im.data;
  for(let j=0,k=0;j<c.height;j++)for(let i=0;i<c.width;i++,k+=4){const p=px((i+.5)/S,(j+.5)/S);d[k]=p[0];d[k+1]=p[1];d[k+2]=p[2];d[k+3]=p[3]??255}
  g.putImageData(im,0,0);return c.toDataURL("image/webp",.92)}
 // fibra fina, grumos y una variación lenta de temperatura
 function sheet(x,y,w,h){const u=x/w,v=y/h,n=noise(u,v,Math.round(w/.8),Math.round(h/.8),1)*7+noise(u,v,Math.round(w/5),Math.round(h/3),2)*4+noise(u,v,Math.max(1,Math.round(w/60)),Math.round(h/60),3)*4,t=noise(u,v,Math.max(1,Math.round(w/80)),Math.round(h/96),4)*5;
  return[250+n+t,251+n,248+n-t]}
 const LX=-.42,LY=-.91,R=6.6;
 function strip(w,right){const H=ROW*8,fold=right?0:w;
  return tile(w,H,(x,y)=>{
   let c=sheet(x,y,w,H);
   const k=Math.floor(y/ROW),cx=w/2+(hash(k,1,9)-.5)*.5,cy=k*ROW+24+(hash(k,2,9)-.5)*.5;
   const dist=(a,b)=>{const dx=a-cx,dy=b-cy,an=Math.atan2(dy,dx);return Math.hypot(dx,dy)-R-noise((an+Math.PI)/6.2832,k/8,14,8,5)*.2};
   const d=dist(x,y),nx=(x-cx)/(d+R||1),ny=(y-cy)/(d+R||1),face=nx*LX+ny*LY; // 1 = borde que mira a la luz
   // el punzón hunde apenas el papel alrededor
   const lip=ss(3.2,0,d)*(d>0)*-face*9;
   // pliegue de la tira: el papel se dobla, no se dibuja
   const q=right?x:w-x,bend=q<9?ss(9,0,q)*(right?-7:6):0;
   let sl=0;if(q<1.5){const m=Math.floor(y/3),off=y-m*3;sl=(off<1.500+hash(m,k,6)*.5?1:0)*ss(1.5,.3,q)*(4+hash(m,3,6)*7)}
   const l=lip-bend-sl;c=[c[0]+l,c[1]+l,c[2]+l];
   if(d<.6){ // adentro: canto del papel, sombra que cae y fondo
    const sh=ss(-2.2,.9,dist(x+LX*2.7,y+LY*2.7)),g=noise(x/w,y/H,20,256,13)*7,lit=ss(-R,R,y-cy)*9;
    let b=[mix(199+lit+g,92,sh),mix(207+lit+g,106,sh),mix(202+lit+g,98,sh)];
    const wall=ss(-.9,-.1,d),wl=face>0?mix(180,112,face):mix(180,250,-face);
    b=[mix(b[0],wl,wall),mix(b[1],wl+3,wall),mix(b[2],wl,wall)];
    const a=ss(.35,-.35,d);c=[mix(c[0],b[0],a),mix(c[1],b[1],a),mix(c[2],b[2],a)]}
   return c})}
 // franja verde impresa: trama fina y tinta despareja
 function bar(){return tile(240,240,(x,y)=>{const p=sheet(x,y,240,240),a=((x+y)%4)-2,b=((x-y+240)%4)-2,dot=ss(1.7,.7,Math.hypot(a,b)*.9),ink=.9+dot*.2+noise(x/240,y/240,40,7,7)*.12+noise(x/240,y/240,190,190,8)*.16;
  return[p[0]-34*ink,p[1]-11*ink,p[2]-26*ink]})}
 // doblez entre hojas: una cae hacia la sombra, la otra agarra luz
 function foldLine(){return tile(240,40,(x,y)=>{const e=y-20+noise(x/240,0,60,1,11)*.35;
  // sin guiones: un pelo de sombra que aparece y desaparece, y las dos caras del doblez
  const hair=ss(.75,.1,Math.abs(e))*(.2+noise(x/240,0,48,1,14)*.22+noise(x/240,0,120,1,15)*.16);
  if(e<.75&&e>-.75&&hair>.02)return[24,40,32,255*hair];
  return e<0?[24,44,34,255*.13*Math.pow(clamp(1+e/20),1.8)]:e<9?[255,255,255,255*.42*Math.pow(1-e/9,1.6)]:[24,44,34,255*.03*ss(9,14,e)*ss(20,14,e)]})}
 return{papel:tile(240,240,(x,y)=>sheet(x,y,240,240)),izquierda:strip(30,false),derecha:strip(30,true),franja:bar(),doblez:foldLine()};
})();
