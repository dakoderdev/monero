// ---------- rubros: los de la lista de mamá, con su pictograma y las palabras que los disparan
const C={
 facu:{n:'Facultad',in:1,k:'facultad,facu,sueldo',i:'<path class="f" d="M12 4 1 9l11 5 11-5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>'},
 os:{n:'Obra social',in:1,k:'obra social,osde,ioma,pami,prepaga',i:'<path class="f" d="M3 3h18v18H3zm7 3v4H6v4h4v4h4v-4h4v-4h-4V6z" fill-rule="evenodd"/>'},
 part:{n:'Particulares',in:1,k:'particular,particulares,paciente,pacientes,consultorio,sesion',i:'<path class="f" d="M4 3h3v10h8v3H4z"/><path d="M5 15v6M14 15v6"/><circle class="f" cx="18" cy="7" r="3"/>'},
 horas:{n:'Cursos y libro',in:1,k:'curso,cursos,libro,charla,horas,honorarios',i:'<path class="f" d="M2 5c4-1 7 0 9 2v13c-2-2-5-3-9-2zM22 5c-4-1-7 0-9 2v13c2-2 5-3 9-2z"/>'},
 alq:{n:'Alquiler',k:'alquiler',i:'<circle cx="7" cy="12" r="4"/><path d="M11 12h11M17 12v5M21 12v4"/>'},
 hijosalq:{n:'Alquiler, hijos',k:'hijos alquiler,alquiler hijos,parte hijos,alquiler de los hijos,alquiler a los hijos',i:'<circle class="f" cx="7" cy="6" r="3"/><circle class="f" cx="17" cy="6" r="3"/><path class="f" d="M3 11h8v10H3zM13 11h8v10h-8z"/>'},
 exp:{n:'Expensas',k:'expensas',i:'<path class="f" fill-rule="evenodd" d="M5 2h14v20h-5v-5h-4v5H5zm3 3v3h3V5zm5 0v3h3V5zm-5 6v3h3v-3zm5 0v3h3v-3z"/>'},
 luz:{n:'Luz',k:'luz,edenor,edesur',i:'<path class="f" d="M14 1 4 14h7l-2 9L20 9h-7z"/>'},
 gas:{n:'Gas',k:'gas,metrogas',i:'<path class="f" fill-rule="evenodd" d="M13 1c1 5 7 7 7 14a8 8 0 0 1-16 0c0-4 2-5 3-8l3 3c2-2 3-5 3-9zm-1 13c-2 2-3 3-3 5a3 3 0 0 0 6 0c0-2-1-3-3-5z"/>'},
 agua:{n:'Agua',k:'agua,aysa',i:'<path class="f" d="M12 1c4 6 7 9 7 14a7 7 0 0 1-14 0c0-5 3-8 7-14z"/>'},
 cisi:{n:'CISI',k:'cisi',i:'<path class="f" fill-rule="evenodd" d="M4 2h11l5 5v15H4zm4 8v2h8v-2zm0 5v2h8v-2z"/>'},
 inmo:{n:'Registro inmobiliario',k:'inmobiliario,registro',i:'<path class="f" fill-rule="evenodd" d="M12 2 1 11h3v11h16V11h3zM8 13h8v2H8zm0 4h8v2H8z"/>'},
 sup:{n:'Súper y comida',k:'super,supermercado,comida,almacen,chino',i:'<path class="f" d="M2 10h20l-3 12H5z"/><path d="m7 10 4-8M17 10l-4-8"/>'},
 verd:{n:'Verdulería',k:'verduleria,verdura,fruta',i:'<path class="f" d="M12 8c6-3 10 1 8 7-1 5-4 8-8 6-4 2-7-1-8-6-2-6 2-10 8-7z"/><path d="M12 8c0-3 1-5 4-6"/>'},
 shab:{n:'Shabat',k:'shabat,jala',i:'<path class="f" d="M5 9h4v10H5zM15 9h4v10h-4zM2 20h20v2H2zM7 1c2 3 2 6 0 6S5 4 7 1zM17 1c2 3 2 6 0 6s-2-3 0-6z"/>'},
 sal:{n:'Salidas',k:'salida,salidas,cine,teatro,restaurante,cafe,cena',i:'<path class="f" d="M3 7h14v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z"/><path d="M17 9h4v5h-4M7 2v3M12 2v3"/>'},
 reg:{n:'Regalos',k:'regalo,regalos',i:'<path class="f" d="M2 7h9v5H2zM13 7h9v5h-9zM4 14h7v8H4zM13 14h7v8h-7z"/><path d="M12 6C8 6 6 2 9 2s3 4 3 4 0-4 3-4 1 4-3 4z"/>'},
 hijo:{n:'Hijo',k:'hijo',i:'<circle class="f" cx="12" cy="5" r="4"/><path class="f" d="M5 11h14v11H5z"/>'},
 vac:{n:'Vacaciones y vuelos',k:'vacaciones,vuelo,vuelos,pasaje,pasajes,hotel',i:'<path class="f" d="M10 2h3l3 8h6v4h-6l-3 8h-3l1-8H6l-2 3H1l1-5-1-5h3l2 3h5z"/>'},
 club:{n:'Club',k:'club',i:'<path class="f" d="M12 2a10 10 0 0 1 5 1.4c-3 5.200-3 12 0 17.200A10 10 0 0 1 7 20.600c3-5.200 3-12 0-17.200A10 10 0 0 1 12 2zM5 4.900c2.500 4.400 2.500 9.800 0 14.200a10 10 0 0 1 0-14.200zM19 4.900a10 10 0 0 1 0 14.200c-2.500-4.400-2.500-9.800 0-14.200z"/>'},
 don:{n:'Donaciones',k:'donacion,donaciones,tzedaka',i:'<path class="f" d="M12 14C2 8 6 1 12 5c6-4 10 3 0 9zM2 16h20l-4 6H6z"/>'},
 ropa:{n:'Ropa',k:'ropa,zapatos,zapatillas',i:'<path class="f" d="m8 2-7 5 3 5 2-1v11h12V11l2 1 3-5-7-5c-1 3-7 3-8 0z"/>'},
 otro:{n:'Otros',k:'',i:'<circle class="f" cx="5" cy="12" r="2.5"/><circle class="f" cx="12" cy="12" r="2.5"/><circle class="f" cx="19" cy="12" r="2.5"/>'}
};
const pic=c=>`<svg class="p" viewBox="0 0 24 24" aria-hidden="true">${C[c].i}</svg>`;

// ---------- datos de ejemplo. Fechas en días de julio de 2026 (0 = 30 de junio). "Hoy" es jueves 16
const TODAY=16;
let M=[
 [1,'alq',620000],[1,'os',128000,'p'],[2,'exp',214000],[2,'part',105000],[3,'facu',1180000],[3,'sup',86400],[3,'verd',9800],[3,'shab',38500],[4,'sal',42000],
 [6,'part',140000],[6,'os',144000,'p'],[7,'luz',48200],[7,'verd',11300],[8,'gas',31700],[8,'os',96000,'p'],[9,'don',25000],[9,'part',70000],[10,'hijosalq',180000],[10,'sup',94100],[10,'shab',41200],[11,'reg',36000],[12,'club',68000],
 [13,'part',105000],[13,'verd',12600],[14,'os',1056000,'j'],[14,'os',112000,'p'],[14,'cisi',22400],[15,'part',70000],[15,'agua',19800],[15,'sup',78300]
].map(([d,c,a,s])=>({d,c,a,s}));
const JUNE=[['1 al 7',256000,210000],['8 al 14',272000,245000],['15 al 21',208000,175000],['22 al 28',240000,210000],['29 y 30',80000,70000]];
const WEEKS=[[-1,5],[6,12],[13,19]], WD=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
const num=d=>d<1?30+d:d, mon=d=>d<1?'junio':'julio', wd=d=>WD[(((d+1)%7)+7)%7];

let wi=2, day=TODAY, tab='week', open=false, learned={}, checks={}, bank=[], batch=null;
const $=s=>document.querySelector(s);
const esc=s=>s.replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
const fmt=n=>(n<0?'−':'')+'$'+Math.abs(n).toLocaleString('es-AR',{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2});
const fh=n=>fmt(n).replace(/[.,]/g,'<u>$&</u>');
const sum=(a,f=x=>x.a)=>a.reduce((t,x)=>t+f(x),0);
const got=m=>C[m.c].in&&m.s!=='p', spent=m=>!C[m.c].in, due=m=>m.s==='p';

// ---------- cifra en matriz de puntos
const G={0:'.###.#...##..###.#.###..##...#.###.',1:'..#...##....#....#....#....#...###.',2:'.###.#...#....#...#...#...#...#####',3:'.###.#...#....#..##.....##...#.###.',4:'...#...##..#.#.#..#.#####...#....#.',5:'######....####.....#....##...#.###.',6:'.###.#....#....####.#...##...#.###.',7:'#####....#...#...#...#....#....#...',8:'.###.#...##...#.###.#...##...#.###.',9:'.###.#...##...#.####....#....#.###.','$':'..#...#####.#...###...#.#####...#..','−':'...............#####...............'};
G[0]='.###.#...##...##...##...##...#.###.';
function dots(n,anim){let x=0,o='';for(const ch of fmt(Math.round(n))){if(ch==='.'){o+=`<circle cx="${x+.5}" cy="6.5" r=".44"/>`;x+=2;continue}
 [...G[ch]].forEach((v,i)=>{if(v==='#')o+=`<circle cx="${x+i%5+.5}" cy="${(i/5|0)+.5}" r=".44"/>`});x+=6}
 return `<svg class="dots ${anim?'print':''}" viewBox="0 0 ${x-1} 7" role="img" aria-label="${fmt(n)}">${o}</svg>`}

// ---------- lectura de lo escrito
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const KEYS=Object.entries(C).flatMap(([c,v])=>v.k.split(',').filter(Boolean).map(k=>[k,c])).sort((a,b)=>b[0].length-a[0].length);
const NUM=/\$?\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?(?:\s*(mil|lucas?|k|palos?|millon(?:es)?)\b)?/;
const DAYW={lunes:0,martes:1,miercoles:2,jueves:3,viernes:4,sabado:5,domingo:6};
function guess(name){const t=' '+norm(name).replace(/[^a-z0-9ñ ]/g,' ').replace(/\s+/g,' ').trim()+' ';
 if(learned[t.trim()])return learned[t.trim()];
 const h=KEYS.find(([k])=>t.includes(' '+k+' '));return h?h[1]:'otro'}
const lkey=n=>norm(n).replace(/[^a-z0-9ñ ]/g,' ').replace(/\s+/g,' ').trim();
function parse(text){
 return text.split(/\n|;|,(?!\d)|(?<=\d|mil|lucas?)\s+y\s+/i).map(s=>s.trim()).filter(Boolean).map((raw,i)=>{
  let t=norm(raw),d=day,s;
  if(/\b(a cobrar|pendiente)\b/.test(t)){s='p';t=t.replace(/\b(a cobrar|pendiente)\b/,'')}
  if(/\bayer\b/.test(t)){d=TODAY-1;t=t.replace(/\bayer\b/,'')}
  for(const w in DAYW)if(new RegExp('\\b'+w+'\\b').test(t)){d=Math.min(WEEKS[wi][0]+DAYW[w],TODAY);t=t.replace(new RegExp('\\b(el )?'+w+'\\b'),'')}
  const m=t.match(NUM);let a=0;
  if(m){a=+(m[1].replace(/\./g,'')+'.'+(m[2]||0));const u=m[3]||'';if(/^(mil|luca|k)/.test(u))a*=1e3;else if(u)a*=1e6}
  const name=t.replace(NUM,'').replace(/\s+/g,' ').trim(),c=guess(name);
  return{id:'t'+i+raw,raw,name,c,a,d,s:C[c].in?s:undefined}})}
const BANK=[[16,'SUPERMERCADO SUC 84',54700],[15,'DEB AUT AGUA',19800],[14,'FARMACIA 1120',18900],[16,'TRANSF DONACION',15000]];
function items(){
 const all=[...parse($('#txt').value),...bank.map(([d,raw,a],i)=>({id:'b'+i,raw,name:raw,c:guess(raw),a,d,bank:1}))];
 return all.map(x=>{const dup=x.a&&M.find(m=>m.c===x.c&&x.c!=='otro'&&m.a===x.a&&Math.abs(m.d-x.d)<4&&!!m.s===!!x.s);
  return{...x,dup,on:!!x.a&&(checks[x.id]??!dup)}})}

// ---------- compartido por las direcciones A y B
const UNIT=20000;
const arrow=d=>`<svg class="p" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const opts=c=>['Entra','Sale'].map((g,i)=>`<optgroup label="${g}">${Object.entries(C).filter(([,v])=>!!v.in===!i).map(([k,v])=>`<option value="${k}" ${k===c?'selected':''}>${k==='otro'&&c==='otro'?'Elegí rubro':v.n}</option>`).join('')}</optgroup>`).join('');
const when=d=>d===TODAY?'Hoy':`${wd(d)} ${num(d)}`;
const period=()=>{const [a,b]=WEEKS[wi];return mon(a)===mon(b)?`${num(a)} al ${num(b)} de ${mon(b)}`:`${num(a)} de ${mon(a)} al ${num(b)} de ${mon(b)}`};
// renglones leídos, todavía sin guardar
function drafts(){const L=items();
 $('#items').innerHTML=L.map((x,i)=>{
  const note=[x.bank||x.c==='otro'?esc(x.name.toLowerCase()):'',!x.a?'falta el importe':x.dup?`ya está, ${wd(x.dup.d).toLowerCase()} ${num(x.dup.d)}`:when(x.d).toLowerCase(),x.s?'a cobrar':''].filter(Boolean).join(', ');
  return `<div class="dr ${x.on?'':'off'}">${pic(x.c)}<span class="n"><select id="s${i}" data-sel="${i}" class="${x.c==='otro'?'ask':''}" aria-label="Rubro de ${esc(x.raw)}">${opts(x.c)}</select><small>${note[0].toUpperCase()+note.slice(1)}</small></span><span class="a ${C[x.c].in&&!x.s?'in':''}">${x.a?(C[x.c].in&&!x.s?'+':'')+fh(x.a):''}</span>${x.a?`<button class="tog" data-tog="${i}" aria-label="${x.on?'Quitar':'Anotar igual'} ${esc(x.raw)}">${x.on?arrow('M6 6l12 12M18 6 6 18'):'Anotar'}</button>`:''}</div>`}).join('');
 const n=L.filter(x=>x.on).length;$('#save').hidden=!n;$('#save').textContent=`Guardar ${n>1?n:''}`.trim();
 document.body.classList.toggle('writing',!!L.length)}
const say=(t,undo)=>$('#say').innerHTML=`<span>${esc(t)}</span>${undo?'<button id="undo">Deshacer</button>':''}`;
function save(){batch=items().filter(x=>x.on).map(x=>({d:x.d,c:x.c,a:x.a,s:x.s,t:x.c==='otro'?x.name.toLowerCase():''}));if(!batch.length)return;
 M.push(...batch);$('#txt').value='';bank=[];checks={};draw(true);say(batch.length>1?`Se guardaron ${batch.length} movimientos`:'Se guardó 1 movimiento',true);$('#txt').focus()}
document.addEventListener('input',e=>{if(e.target.id==='txt'){checks={};drafts()}});
document.addEventListener('keydown',e=>{if(e.target.id==='txt'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();save()}});
document.addEventListener('change',e=>{const i=e.target.dataset.sel;if(i===undefined)return;const x=items()[i],k=lkey(x.name);if(k)learned[k]=e.target.value;drafts();$('#s'+i).focus();if(k)say(`La próxima, «${x.name.toLowerCase()}» va a ${C[e.target.value].n}`)});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const s=b.dataset;
 if(s.tog!==undefined){const x=items()[s.tog];checks[x.id]=!x.on;drafts();$(`[data-tog="${s.tog}"]`)?.focus()}
 else if(b.id==='save')save()
 else if(b.id==='undo'){M=M.filter(m=>!batch.includes(m));draw(true);say('Listo, se deshizo')}
 else if(b.id==='bank'){bank=bank.length?[]:BANK;checks={};drafts();$('#txt').focus()}
 else{$('#say').innerHTML='';act(b,s)}});
