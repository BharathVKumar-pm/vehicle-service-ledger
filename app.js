{
/* ---------- helpers ---------- */
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const N=v=>{const x=Number(v);return isFinite(x)?x:0};
const r2=v=>Math.round(N(v)*100)/100;
const inr=v=>'₹'+N(v).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const inr0=v=>'₹'+Math.round(N(v)).toLocaleString('en-IN');
const km=v=>v==null||v===''?'—':Math.round(N(v)).toLocaleString('en-IN')+' km';
const pd=s=>{if(!s)return null;const[a,b,c]=String(s).split('-').map(Number);return a?new Date(a,(b||1)-1,c||1):null};
const fd=s=>{const d=pd(s);return d?d.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}):'—'};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const days=(a,b)=>{const x=pd(a),y=pd(b);return x&&y?Math.round((y-x)/864e5):null};
const addDays=(s,n)=>{const d=pd(s);if(!d)return null;d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const addMonths=(s,n)=>{const d=pd(s);if(!d)return null;d.setMonth(d.getMonth()+N(n));return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const slug=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
function toast(m){const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>t.style.display='none',2600)}
function modal(html,bind){$('#mbox').innerHTML=html;$('#modal').style.display='flex';bind&&bind($('#mbox'));const f=$('#mbox').querySelector('button,input');f&&f.focus()}
function closeModal(){$('#modal').style.display='none'}
function ask(msg,yes,fn){modal(`<h3>${esc(msg)}</h3><div class="toolbar" style="justify-content:flex-end"><button class="btn" id="mn">Cancel</button><button class="btn p" id="my">${esc(yes)}</button></div>`,b=>{b.querySelector('#mn').onclick=closeModal;b.querySelector('#my').onclick=()=>{closeModal();fn()}})}
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});

/* ---------- state ---------- */
const S={inv:{},veh:{},set:{jc_types:{},include_proforma:true},db:null,loaded:false,canWrite:true};
const CATS=[
 ['Diagnostics',/DIAGNOS|MISCELLANEOUS|INSPECTION ONLY/],
 ['Filters & fluids',/FILTER|ELEMENT|SERVICE KIT|LIFE MAX|GREASE|BRAKE FLUID|COOLANT|ENGINE OIL|TRANSMISSION OIL|PREMIUM PLUS/],
 ['Clutch & transmission',/CLUTCH|GEAR ?BOX|SYNCHRO|T\/M|M\/T|PROPELLER|PILOT BEARING|BEARING ROLLER|BEARING MAIN SHAFT|SNAP RING|HUB LOCK|M32X|RELEASE BEARING|BEARING BALL|MAIN SHAFT/],
 ['Engine & fuel',/INJECT|TURBO|UNIT PUMP|INJECTION PUMP|FUEL|ROCKER|FRONT COVER|DAMPER|OIL PAN|STRAINER|OIL RETURN|V-BAND|SCR|DE-CRYST|GASKET_|OIL SEAL FRONT|ENGINE/],
 ['Cooling & air',/RADIATOR|INTERCOOL|FAN|SHROUD|HOSE|BELT|BLOWER|AIR COMPRESSOR|P\/S HOSE/],
 ['Brakes, steering & wheels',/BRAKE|LINING|RIVET|HUB|WHEEL|TIE ROD|DRAG LINK|END ASSEMBLY|ALIGNMENT|CIRCLIP|SPLIT PIN/],
 ['Electrical & lamps',/LAMP|ELECTRICAL|RADIO|WIPER|HARNESS|BATTERY|INDICATOR|CABLE TIE/],
 ['Cabin & body',/PANEL|BODY|DOOR|BUMPER|MUDGUARD|WINDSHIELD|GLASS|PILLAR|STICKER|LOGO|BADG|MIRROR|FENDER|STEP|PAINT|ACCIDENT|CABIN|GARNISH|BEZZEL|BEZEL|IP_|IP SUB|SCUFF|HEEL|CAP|CLIP|GRILL|SUPD|FUPD|RUPD|GAP HIDER|KNEE|TAPE|IDENTIFIER|ADHESIVE|SHEETS|CCB|WEATHER STRIP|SEAL 2.0|SEALENT|ACCESSORIES|MARKER|CABLEBAND|GROMMET|L CLAMP/],
 ['Consumables & hardware',/COTTON|CONSUMABLE|BOLT|NUT|WASHER|SCREW|SCR-W|O-RING|SEALING RING|GASKET MAKER|KEY WOODRUFF|HOSE CLAMP|SEAL GASKET/],
];
const catOf=it=>it.cat||((CATS.find(([,re])=>re.test(String(it.desc||'').toUpperCase()))||['Other'])[0]);
const JC=c=>S.set.jc_types?.[c]||c||'—';
function calc(inv){const t={spare:0,lube:0,labour:0,taxable:0,gst:0,total:0,disc:0,lines:0};
 for(const i of inv.items||[]){const k=i.kind==='Labour'?'labour':i.kind==='Lube'?'lube':'spare';t[k]+=N(i.taxable);t.taxable+=N(i.taxable);t.gst+=N(i.cgst)+N(i.sgst)+N(i.igst)+N(i.cess);t.total+=N(i.total);t.disc+=N(i.disc);t.lines++}
 for(const k in t)t[k]=r2(t[k]);return t}
function checks(inv){const out=[],t=calc(inv);
 if(Math.abs(t.total-N(inv.invoice_amount))>0.05)out.push(['r',`Line totals ${inr(t.total)} ≠ invoice amount ${inr(inv.invoice_amount)}`]);
 for(const i of inv.items||[]){const g=N(i.taxable)*N(i.rate)/100,gg=N(i.cgst)+N(i.sgst)+N(i.igst);
  if(N(i.rate)&&Math.abs(g-gg)>0.06)out.push(['w',`${i.code||i.desc}: GST ${inr(gg)} vs ${i.rate}% of taxable ${inr(g)}`]);
  if(Math.abs(N(i.taxable)+N(i.cgst)+N(i.sgst)+N(i.igst)+N(i.cess)-N(i.total))>0.05)out.push(['w',`${i.code||i.desc}: taxable + GST ≠ line total`]);
  if(i.kind!=='Labour'&&Math.abs(N(i.unit)*N(i.qty)-N(i.disc)-N(i.taxable))>0.06)out.push(['w',`${i.code||i.desc}: rate ${inr(i.unit)} × qty ${i.qty} − discount ≠ taxable ${inr(i.taxable)} (as printed on the invoice)`]);}
 if(inv.job_card_date&&inv.invoice_date&&days(inv.job_card_date,inv.invoice_date)<0)out.push(['w','Invoice date is before job card date']);
 return out}
const counts=inv=>inv.doc_type!=='Proforma'||S.set.include_proforma!==false;
const companyFromFile=f=>{let n=String(f||'').replace(/\.pdf$/i,'').replace(/^\s*copy of\s+/i,'').replace(/\s*\(\d+\)\s*$/,'').replace(/pdf$/i,'').replace(/[\d_]+/g,' ').replace(/[-–.]+/g,' ').replace(/\b(P ?LTD|PVT|LTD|LIMITED|PRIVATE)\b/gi,' ').replace(/\s+/g,' ').trim();const k=n.toUpperCase().replace(/[^A-Z]/g,'');if(!k)return '';if(/^PSN/.test(k))return 'PSN Automobiles';return n.replace(/\w\S*/g,w=>w[0].toUpperCase()+w.slice(1).toLowerCase())};
const coOf=i=>i.company||companyFromFile(i.source_file)||i.workshop||'';
let CO='';try{CO=localStorage.getItem('ledger-co')||''}catch(e){}
const allInvs=()=>Object.values(S.inv).sort((a,b)=>String(a.invoice_date).localeCompare(String(b.invoice_date))||N(a.odometer)-N(b.odometer));
const invs=()=>allInvs().filter(i=>!CO||(CO.startsWith('w:')?coOf(i)===CO.slice(2):i.customer===CO.slice(2)));
function fillCo(){const sel=$('#cof');const A=allInvs();const ws=[...new Set(A.map(coOf).filter(Boolean))].sort(),cs=[...new Set(A.map(i=>i.customer).filter(Boolean))].sort();
 sel.innerHTML=`<option value="">All companies</option><optgroup label="Service company">${ws.map(w=>`<option value="w:${esc(w)}">${esc(w)}</option>`).join('')}</optgroup><optgroup label="Customer company">${cs.map(c=>`<option value="c:${esc(c)}">${esc(c)}</option>`).join('')}</optgroup>`;
 if(CO&&![...sel.options].some(o=>o.value===CO))CO='';sel.value=CO}
$('#cof').addEventListener('change',e=>{CO=e.target.value;try{localStorage.setItem('ledger-co',CO)}catch(err){}if(!editing)route()});
const vehInvs=reg=>invs().filter(i=>slug(i.reg)===slug(reg));
function vehicles(){const m={};const have=new Set(invs().map(i=>slug(i.reg)));for(const v of Object.values(S.veh))if(!CO||have.has(slug(v.reg)))m[slug(v.reg)]=v;for(const i of invs()){const k=slug(i.reg);if(k&&!m[k])m[k]={reg:i.reg,model:'',owner:i.customer}}return Object.values(m)}
function vstats(reg){const L=vehInvs(reg),C=L.filter(counts),v=S.veh[slug(reg)]||{};
 const t={spend:0,spare:0,lube:0,labour:0,gst:0,visits:L.length};for(const i of C){const c=calc(i);t.spend+=c.total;t.spare+=c.spare;t.lube+=c.lube;t.labour+=c.labour;t.gst+=c.gst}
 const od=L.filter(i=>N(i.odometer)>0);const first=od[0],last=od[od.length-1];
 t.first=first;t.last=last;t.kmSpan=first&&last?N(last.odometer)-N(first.odometer):0;
 const dspan=first&&last?days(first.invoice_date,last.invoice_date):0;t.kmDay=dspan>0?t.kmSpan/dspan:null;
 t.cpk=t.kmSpan>0?C.filter(i=>i!==first||C.length===1).reduce((s,i)=>s+calc(i).total,0)/t.kmSpan:null;
 const tats=L.map(i=>days(i.job_card_date,i.invoice_date)).filter(x=>x!=null&&x>=0);t.tat=tats.length?tats.reduce((a,b)=>a+b,0)/tats.length:null;
 t.estOdo=last&&t.kmDay?Math.round(N(last.odometer)+t.kmDay*Math.max(0,days(last.invoice_date,today()))):last?N(last.odometer):null;
 {const kd=kmPerDay(reg),R=readings(reg),lr=R[R.length-1];if(kd!=null)t.kmDay=kd;if(lr&&(!last||lr.odo>=N(last.odometer)))t.estOdo=Math.round(lr.odo+(t.kmDay||0)*Math.max(0,days(lr.date,today())))}
 const pmsKm=N(v.pms_km)||N(S.set.pms_km),pmsDays=N(v.pms_days)||N(S.set.pms_days);const lp=[...L].reverse().find(i=>i.pms);
 t.pms={last:lp,km:pmsKm,days:pmsDays,dueKm:lp&&pmsKm?N(lp.odometer)+pmsKm:null,dueDate:lp&&pmsDays?addDays(lp.invoice_date,pmsDays):null};
 t.open=[];for(const i of L)for(const f of i.findings||[])if(!['Done','Declined'].includes(f.status))t.open.push({...f,inv:i});
 return t}
function pmsState(t){const p=t.pms;if(!p.last)return['w','No periodic service marked yet'];if(!p.km&&!p.days)return['','Set a service interval in Setup'];
 const kmLeft=p.dueKm!=null&&t.estOdo!=null?p.dueKm-t.estOdo:null,dLeft=p.dueDate?days(today(),p.dueDate):null;
 if((kmLeft!=null&&kmLeft<0)||(dLeft!=null&&dLeft<0))return['r','Periodic service overdue'];
 if((kmLeft!=null&&kmLeft<2000)||(dLeft!=null&&dLeft<30))return['w','Periodic service due soon'];return['g','Periodic service on schedule']}

/* ---------- rendering ---------- */
const app=$('#app');
function route(){route0();if(!canEdit())document.querySelectorAll('a[href="#new"],a[href^="#e-"],#del,#addv,#editv,#sset,#addhere,#x4').forEach(e=>(e.closest('label')||e).remove())}
function route0(){const h=decodeURIComponent(location.hash.slice(1))||'fleet';if(S.loaded)fillCo();{const n=pendingInbox().length,b=$('#inboxn');if(b){b.textContent=n?' ('+n+')':''}}
 document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on',h===a.dataset.r||(h.startsWith('v-')&&a.dataset.r==='fleet')||((h.startsWith('i-')||h.startsWith('e-')||h==='new')&&a.dataset.r==='invoices')||((h.startsWith('s-')||h.startsWith('se-'))&&a.dataset.r==='estimates')));
 document.querySelector('.hero')?.remove();
 if(!S.loaded){app.innerHTML=`<p class="mut" style="padding:40px 0">Opening the ledger…</p>`;return}
 if(h.startsWith('v-')){viewVehicle(h.slice(2));vehicleExtras(h.slice(2));return}
 if(h.startsWith('i-')){viewInvoice(h.slice(2));invoiceExtras(h.slice(2));return}
 if(h.startsWith('s-'))return viewEstimate(h.slice(2));
 if(h.startsWith('se-')){if(!canEdit()){app.innerHTML='<div class="empty" style="margin-top:24px">Your login can view the ledger but not change it.</div>';return}return editEstimate(h==='se-new'?null:h.slice(3))}
 if(h==='warranty')return viewWarranty();
 if(h==='estimates')return viewEstimates();
 if(h==='fuel')return viewFuel();
 if(h==='fleet'||!h){viewFleet();fleetExtras();return}
 if((h.startsWith('e-')||h==='new')&&!canEdit()){app.innerHTML='<div class="empty" style="margin-top:24px">Your login can view the ledger but not change it. Ask an admin to make you an editor.</div>';return}
 if(h.startsWith('e-'))return editInvoice(h.slice(2));
 if(h==='new')return editInvoice(null);
 if(h==='users')return viewUsers();
 if(h==='inbox')return viewInbox();
 ({fleet:viewFleet,invoices:viewInvoices,parts:viewParts,labour:viewLabour,gst:viewGst,setup:viewSetup}[h]||(()=>{viewFleet();fleetExtras()}))();
 }
window.addEventListener('hashchange',()=>{if(!S.user)return;if(editing&&!confirmLeave())return;route();scrollTo(0,0)});
let editing=null;const confirmLeave=()=>{editing=null;return true};

function heroBand(inner){const d=document.createElement('section');d.className='hero';d.innerHTML=`<div class="wrap">${inner}</div>`;app.before(d);return d}

/* odometer timeline */
function drawTimeline(svg,list,t){const draw=()=>{const W=svg.clientWidth||700,H=150,pad=30;const L=list.filter(i=>N(i.odometer)>0);if(!L.length){svg.innerHTML='';return}
 const lo=Math.min(...L.map(i=>N(i.odometer))),hi=Math.max(t.estOdo||0,...L.map(i=>N(i.odometer)));const span=Math.max(1,hi-lo);const x=v=>pad+(N(v)-lo)/span*(W-2*pad);
 const max=Math.max(...L.map(i=>calc(i).total)),rs=Math.max(.45,Math.min(1,W/800));let s=`<line x1="${pad}" x2="${W-pad}" y1="88" y2="88" stroke="rgba(255,255,255,.55)" stroke-width="2"/>`;
 const ticks=5;for(let k=0;k<=ticks;k++){const v=lo+span*k/ticks;s+=`<line x1="${x(v)}" x2="${x(v)}" y1="84" y2="92" stroke="rgba(255,255,255,.55)"/><text x="${x(v)}" y="140" fill="rgba(255,255,255,.8)" font-size="12" text-anchor="middle">${esc(Math.round(v/1000))}k km</text>`}
 if(t.pms.dueKm&&t.pms.dueKm<=hi){s+=`<line x1="${x(Math.min(t.pms.dueKm,hi))}" x2="${x(Math.min(t.pms.dueKm,hi))}" y1="40" y2="112" stroke="#fff" stroke-dasharray="4 4"/><text x="${x(Math.min(t.pms.dueKm,hi))}" y="125" fill="#fff" font-size="12" text-anchor="middle">service due</text>`}
 L.forEach((i,n)=>{const c=calc(i),r=(5+18*Math.sqrt(c.total/max))*rs;const col=i.pms?'#ffffff':/ZS03|ACCIDENT/i.test(i.job_card_type+JC(i.job_card_type))?'#ff5a63':'#9fd0ff';
  s+=`<a href="#i-${esc(slug(i.invoice_no))}"><circle cx="${x(i.odometer)}" cy="88" r="${r}" fill="${col}" fill-opacity="${i.doc_type==='Proforma'?.45:.9}" stroke="#0b4f8a"><title>${esc(fd(i.invoice_date)+' · '+km(i.odometer)+' · '+inr0(c.total)+' · '+JC(i.job_card_type))}</title></circle></a>`;
  if(W>=640?c.total>max*0.12:c.total===max)s+=`<text x="${x(i.odometer)}" y="${n%2?118+r*0.3:58-r*0.3}" fill="#fff" font-size="12.5" font-weight="600" text-anchor="middle">${esc(inr0(c.total))}</text>`});
 if(t.estOdo&&t.last&&t.estOdo>N(t.last.odometer))s+=`<path d="M${x(t.estOdo)} 80 l6 8 l-6 8 l-6 -8z" fill="#ffd84a"><title>Estimated today: ${esc(km(t.estOdo))}</title></path><text x="${x(t.estOdo)}" y="70" fill="#ffd84a" font-size="12" text-anchor="end">today ≈ ${esc(km(t.estOdo))}</text>`;
 svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('height',H);svg.innerHTML=s};
 const ro=new ResizeObserver(draw);ro.observe(svg);draw()}

function viewFleet(){const V=vehicles();const all=invs().filter(counts);let tot=0,gst=0;for(const i of all){const c=calc(i);tot+=c.total;gst+=c.gst}
 const shops=new Set(invs().map(coOf)),custs=new Set(invs().map(i=>i.customer));
 heroBand(`<h2 style="margin:18px 0 4px;font-size:40px">${V.length} vehicle${V.length===1?'':'s'}, ${invs().length} workshop visits, ${inr0(tot)} spent</h2>
 <p style="margin:0;opacity:.9">${shops.size} service compan${shops.size===1?'y':'ies'} · ${custs.size} customer compan${custs.size===1?'y':'ies'} · GST paid ${inr0(gst)}${S.set.include_proforma===false?' · proformas left out':''}${CO?' · showing '+esc(CO.slice(2))+' only':''}</p>
 <div class="toolbar" style="margin-bottom:0"><a class="btn p" style="display:inline-flex;align-items:center;text-decoration:none;background:#fff;color:#0b4f8a" href="#new">Add invoice</a><button class="btn" id="addv" style="background:transparent;color:#fff;border-color:rgba(255,255,255,.5)">Add vehicle</button></div>`);
 $('#addv').onclick=()=>editVehicle(null);
 {const ri=rateIssues(invs());if(ri.length){const d=document.createElement('p');d.innerHTML=`<a href="#parts" class="tag r" style="font-size:15px;padding:6px 12px;text-decoration:none">${esc(inr0(ri.reduce((s,r)=>s+r.extra,0)))} paid above agreed or previous rates on ${ri.length} line${ri.length>1?'s':''}</a>`;document.querySelector('.hero .wrap').append(d)}}
 {const pend=pendingInbox();if(pend.length){const d=document.createElement('p');d.innerHTML=`<a href="#inbox" class="tag w" style="font-size:15px;padding:6px 12px;text-decoration:none">${pend.length} invoice file${pend.length>1?'s':''} in the inbox need${pend.length>1?'':'s'} attention</a>`;document.querySelector('.hero .wrap').append(d)}}
 if(!V.length){app.innerHTML=`<div class="empty" style="margin-top:24px">No invoices yet. Add the first one to start the ledger.</div>`;return}
 app.innerHTML=`<h2>Vehicles</h2><div class="vcards">${V.map(v=>{const t=vstats(v.reg),ps=pmsState(t);return `<a class="vcard" href="#v-${esc(slug(v.reg))}"><span class="plate">${esc(v.reg)}</span>
 <p class="mut" style="margin:8px 0">${esc([v.make,v.model].filter(Boolean).join(' ')||'Model not set')} · ${esc(v.owner||'')}</p>
 <div class="dl"><div><span>Spent</span>${esc(inr0(t.spend))}</div><div><span>Visits</span>${t.visits}</div><div><span>Last visit</span>${esc(t.last?fd(t.last.invoice_date):'—')}</div><div><span>Last odometer</span>${esc(km(t.last?.odometer))}</div></div>
 <div class="chk"><span class="tag ${ps[0]}">${esc(ps[1])}</span>${t.open.length?`<span class="tag w">${t.open.length} advisor finding${t.open.length>1?'s':''} open</span>`:''}${wtyState(v)[2]}</div></a>`}).join('')}</div>
 <h2>Latest visits</h2>${invTable(invs().slice(-8).reverse())}`}

function wtyState(v){if(!v||!v.sale_date||(!v.warranty_months&&!v.warranty_km))return[null,'',`<span class="tag">Warranty terms not set</span>`];
 const end=v.warranty_months?addMonths(v.sale_date,v.warranty_months):null;const t=vstats(v.reg);const odo=t.estOdo;
 const active=(!end||days(today(),end)>=0)&&(!v.warranty_km||odo==null||odo<=N(v.warranty_km));
 return[active,end,`<span class="tag ${active?'g':''}">${active?'Under vehicle warranty':'Vehicle warranty ended'}</span>`]}

function invTable(L,opts={}){if(!L.length)return `<div class="empty">No invoices match.</div>`;
 return `<div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Document</th><th>Vehicle</th><th class="n">Odometer</th><th>Work type</th><th>Service company</th><th class="n">Parts</th><th class="n">Labour</th><th class="n">GST</th><th class="n">Total</th><th class="n">Days in shop</th><th>Check</th></tr></thead><tbody>${L.map(i=>{const c=calc(i),k=checks(i),tat=days(i.job_card_date,i.invoice_date);
 return `<tr class="click" data-go="i-${esc(slug(i.invoice_no))}"><td>${esc(fd(i.invoice_date))}</td><td><a href="#i-${esc(slug(i.invoice_no))}">${esc(i.invoice_no)}</a> ${i.doc_type==='Proforma'?'<span class="tag">Proforma</span>':''}${i.pms?' <span class="tag b">PMS</span>':''}</td><td>${esc(i.reg)}</td><td class="n">${esc(km(i.odometer))}</td><td>${esc(JC(i.job_card_type))}</td><td>${esc(coOf(i))}</td><td class="n">${esc(inr0(c.spare+c.lube))}</td><td class="n">${esc(inr0(c.labour))}</td><td class="n">${esc(inr0(c.gst))}</td><td class="n"><b>${esc(inr0(c.total))}</b></td><td class="n">${tat==null?'—':tat}</td><td>${k.some(x=>x[0]==='r')?'<span class="tag r">Mismatch</span>':k.length?`<span class="tag w">${k.length} note${k.length>1?'s':''}</span>`:'<span class="tag g">Tallies</span>'}</td></tr>`}).join('')}</tbody></table></div>`}
app.addEventListener('click',e=>{const tr=e.target.closest('tr[data-go]');if(tr&&!e.target.closest('a,button,input,select'))location.hash=tr.dataset.go});

function viewVehicle(key){const v=S.veh[key]||vehicles().find(x=>slug(x.reg)===key);if(!v){app.innerHTML='<div class="empty">Vehicle not found.</div>';return}
 const L=vehInvs(v.reg),t=vstats(v.reg),ps=pmsState(t),w=wtyState(v);
 const hb=heroBand(`<p style="margin:16px 0 8px"><a href="#fleet" style="color:#fff">← Fleet</a></p><span class="plate">${esc(v.reg)}</span>
 <div class="meta"><span>${esc([v.make,v.model].filter(Boolean).join(' ')||'Model not set')}</span><span>Chassis ${esc(v.chassis||'—')}</span><span>Engine ${esc(v.engine||'—')}</span><span>Sold ${esc(fd(v.sale_date))}</span><span>${esc(v.owner||'')}</span></div>
 <div class="kpis"><div><b>${esc(inr0(t.spend))}</b><span>Total spent</span></div><div><b>${t.visits}</b><span>Workshop visits</span></div><div><b>${esc(km(t.kmSpan))}</b><span>Covered between visits</span></div><div><b>${t.cpk!=null?'₹'+t.cpk.toFixed(2):'—'}</b><span>Workshop cost per km</span></div><div><b>${t.kmDay!=null?Math.round(t.kmDay):'—'}</b><span>Average km per day</span></div><div><b>${t.tat!=null?t.tat.toFixed(1):'—'}</b><span>Average days in workshop</span></div></div>
 <svg id="tl" role="img" aria-label="Odometer timeline of workshop visits"></svg>
 <p style="margin:4px 0 0;font-size:13px;opacity:.85">Each circle is a visit on the odometer, sized by bill. White: periodic service · red: accident/body · light blue: repairs · faded: proforma. Yellow marker: estimated odometer today.</p>
 <div class="toolbar" style="margin-bottom:0"><a class="btn" href="#new" id="addhere" style="display:inline-flex;align-items:center;text-decoration:none;background:#fff;color:#0b4f8a">Add invoice for this vehicle</a><button class="btn" id="editv" style="background:transparent;color:#fff;border-color:rgba(255,255,255,.5)">Edit vehicle details</button></div>`);
 drawTimeline(hb.querySelector('#tl'),L,t);hb.querySelector('#editv').onclick=()=>editVehicle(v);hb.querySelector('#addhere').onclick=()=>{newFor=v.reg};
 /* category spend */
 const cat={};for(const i of L.filter(counts))for(const it of i.items||[]){const c=catOf(it);cat[c]=(cat[c]||0)+N(it.total)}
 const cats=Object.entries(cat).sort((a,b)=>b[1]-a[1]);const cmax=cats[0]?.[1]||1;
 /* parts history & repeats */
 const parts={};for(const i of L)for(const it of i.items||[]){if(it.kind==='Labour')continue;const k=slug(it.code)||it.desc;(parts[k]=parts[k]||[]).push({...it,inv:i})}
 const repeats=Object.values(parts).filter(a=>a.length>1&&!/Consumables/.test(catOf(a[0]))&&a[0].kind!=='Lube');
 /* warranties on parts */
 const pw=[];for(const i of L)for(const it of i.items||[]){if(!it.wty_months&&!it.wty_km)continue;const end=it.wty_months?addMonths(i.invoice_date,it.wty_months):null;const endKm=it.wty_km?N(i.odometer)+N(it.wty_km):null;const act=(!end||days(today(),end)>=0)&&(!endKm||t.estOdo==null||t.estOdo<=endKm);pw.push({it,i,end,endKm,act})}
 const pmsL=L.filter(i=>i.pms);
 app.innerHTML=`<div class="grid2" style="margin-top:26px">
 <div class="card"><h3>Periodic service</h3><p><span class="tag ${ps[0]}">${esc(ps[1])}</span></p>
 <div class="dl"><div><span>Last periodic service</span>${t.pms.last?`<a href="#i-${esc(slug(t.pms.last.invoice_no))}">${esc(fd(t.pms.last.invoice_date))}</a> at ${esc(km(t.pms.last.odometer))}`:'—'}</div><div><span>Interval</span>${t.pms.km?esc(km(t.pms.km)):'—'} / ${t.pms.days?t.pms.days+' days':'—'}</div><div><span>Next due at</span>${esc(km(t.pms.dueKm))}</div><div><span>Next due by</span>${esc(fd(t.pms.dueDate))}</div></div>
 ${t.pms.dueKm&&t.pms.last?(()=>{const done=Math.max(0,Math.min(1,(t.estOdo-N(t.pms.last.odometer))/t.pms.km));return `<p class="mut" style="margin:12px 0 4px;font-size:13px">${esc(km(Math.max(0,t.pms.dueKm-t.estOdo)))} left (estimated)</p><div class="prog"><i class="${done>=1?'r':''}" style="width:${done*100}%"></i></div>`})():''}
 <p class="mut" style="font-size:13px">Visits marked as periodic service: ${pmsL.length?pmsL.map(i=>esc(fd(i.invoice_date))).join(', '):'none'}. Mark a visit as periodic service in its editor.</p></div>
 <div class="card"><h3>Warranty</h3><p>${w[2]}</p><div class="dl"><div><span>Vehicle warranty</span>${v.warranty_months?esc(v.warranty_months+' months'):'—'} / ${esc(km(v.warranty_km))}</div><div><span>Ends on</span>${esc(fd(w[1]))}</div></div>
 <h3 style="margin-top:14px;font-size:18px">Part warranties recorded</h3>${pw.length?`<table class="stack"><thead><tr><th>Part</th><th>Fitted</th><th>Valid till</th><th>Status</th></tr></thead><tbody>${pw.map(p=>`<tr><td>${esc(p.it.desc)} <span class="mut">${esc(p.it.code)}</span></td><td>${esc(fd(p.i.invoice_date))}</td><td>${esc([p.end?fd(p.end):'',p.endKm?km(p.endKm):''].filter(Boolean).join(' / '))}</td><td><span class="tag ${p.act?'g':''}">${p.act?'Active':'Ended'}</span></td></tr>`).join('')}</tbody></table>`:'<p class="mut" style="font-size:14px">None yet. Enter warranty months or km against a part in the invoice editor and it shows here, so a repeat failure can be claimed.</p>'}
 ${L.some(i=>(i.items||[]).some(x=>x.cover&&x.cover!=='Paid'))?`<p style="font-size:14px">Items not paid by you: ${L.flatMap(i=>(i.items||[]).filter(x=>x.cover&&x.cover!=='Paid').map(x=>esc(x.desc)+' ('+esc(x.cover)+')')).join(', ')}</p>`:''}</div>
 </div>
 <h2>Where the money went</h2><div class="grid2"><div>${cats.map(([k,val])=>`<div class="bar"><span>${esc(k)}</span><i style="width:${val/cmax*100}%"></i><b>${esc(inr0(val))}</b></div>`).join('')}<p class="mut" style="font-size:13px">Grouped by part and job description, GST included. Change a line's group in the invoice editor.</p></div>
 <div>${[['Spare parts',t.spare],['Lubes & oils',t.lube],['Labour',t.labour],['GST',t.gst]].map(([k,val])=>`<div class="bar"><span>${k}</span><i class="${k==='GST'?'r':''}" style="width:${val/Math.max(t.spare,t.labour,t.lube,t.gst,1)*100}%"></i><b>${esc(inr0(val))}</b></div>`).join('')}</div></div>
 ${t.open.length?`<h2>Open advisor findings</h2><div class="scroll"><table class="stack"><thead><tr><th>Found on</th><th>Finding</th><th>Status</th><th class="n">Estimate</th></tr></thead><tbody>${t.open.map(f=>`<tr><td><a href="#i-${esc(slug(f.inv.invoice_no))}">${esc(fd(f.inv.invoice_date))}</a></td><td>${esc(f.text)}</td><td><span class="tag w">${esc(f.status||'Open')}</span></td><td class="n">${f.est?esc(inr0(f.est)):'—'}</td></tr>`).join('')}</tbody></table></div>`:''}
 <h2>Parts replaced more than once</h2>${repeats.length?`<div class="scroll"><table class="stack"><thead><tr><th>Part</th><th>Code</th><th>Replaced on</th><th class="n">Km between</th><th class="n">Rate change</th></tr></thead><tbody>${repeats.map(a=>{const gaps=a.slice(1).map((x,n)=>N(x.inv.odometer)-N(a[n].inv.odometer));const ch=a.length>1&&N(a[0].unit)?(N(a[a.length-1].unit)/N(a[0].unit)-1)*100:0;
 return `<tr><td>${esc(a[0].desc)}</td><td>${esc(a[0].code)}</td><td>${a.map(x=>`<a href="#i-${esc(slug(x.inv.invoice_no))}">${esc(fd(x.inv.invoice_date))}</a>`).join(', ')}</td><td class="n">${gaps.map(g=>esc(km(g))).join(', ')}</td><td class="n" style="color:${ch>0.5?'var(--red)':'inherit'}">${ch?(ch>0?'+':'')+ch.toFixed(1)+'%':'—'}</td></tr>`}).join('')}</tbody></table></div>`:'<p class="mut">No part code has been bought twice for this vehicle.</p>'}
 <h2>Service history</h2>${invTable([...L].reverse())}
 <details style="margin-top:28px"><summary style="cursor:pointer;font:700 24px 'Barlow Condensed',sans-serif">Every part fitted (${L.reduce((s,i)=>s+(i.items||[]).filter(x=>x.kind!=='Labour').length,0)} lines)</summary>${partsTable(L.flatMap(i=>(i.items||[]).filter(x=>x.kind!=='Labour').map(x=>({...x,inv:i}))).reverse())}</details>
 <details style="margin-top:18px"><summary style="cursor:pointer;font:700 24px 'Barlow Condensed',sans-serif">Every labour job (${L.reduce((s,i)=>s+(i.items||[]).filter(x=>x.kind==='Labour').length,0)} lines)</summary>${labourTable(L.flatMap(i=>(i.items||[]).filter(x=>x.kind==='Labour').map(x=>({...x,inv:i}))).reverse())}</details>`}
let newFor=null;

function partsTable(rows){if(!rows.length)return '<div class="empty">No parts recorded.</div>';return `<div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Code</th><th>Part</th><th>Group</th><th>HSN</th><th class="n">GST %</th><th class="n">Qty</th><th class="n">Rate</th><th class="n">Taxable</th><th class="n">GST</th><th class="n">Total</th><th>Paid by</th></tr></thead><tbody>${rows.map(x=>`<tr><td><a href="#i-${esc(slug(x.inv.invoice_no))}">${esc(fd(x.inv.invoice_date))}</a></td><td>${esc(x.code)}</td><td>${esc(x.desc)}${x.kind==='Lube'?' <span class="tag">Lube</span>':''}</td><td>${esc(catOf(x))}</td><td>${esc(x.hsn)}</td><td class="n">${esc(x.rate)}</td><td class="n">${esc(x.qty)} ${esc(x.uom||'')}</td><td class="n">${esc(inr(x.unit))}</td><td class="n">${esc(inr(x.taxable))}</td><td class="n">${esc(inr(N(x.cgst)+N(x.sgst)+N(x.igst)))}</td><td class="n"><b>${esc(inr(x.total))}</b></td><td>${esc(x.cover||'Paid')}</td></tr>`).join('')}</tbody></table></div>`}
function labourTable(rows){if(!rows.length)return '<div class="empty">No labour recorded.</div>';return `<div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Code</th><th>Job</th><th>Group</th><th class="n">Charge</th><th class="n">Discount</th><th class="n">GST</th><th class="n">Total</th></tr></thead><tbody>${rows.map(x=>`<tr><td><a href="#i-${esc(slug(x.inv.invoice_no))}">${esc(fd(x.inv.invoice_date))}</a></td><td>${esc(x.code)}</td><td>${esc(x.desc)}</td><td>${esc(catOf(x))}</td><td class="n">${esc(inr(x.unit))}</td><td class="n">${esc(inr(x.disc))}</td><td class="n">${esc(inr(N(x.cgst)+N(x.sgst)+N(x.igst)))}</td><td class="n"><b>${esc(inr(x.total))}</b></td></tr>`).join('')}</tbody></table></div>`}

function viewInvoice(no){const i=S.inv[no];if(!i){app.innerHTML='<div class="empty" style="margin-top:24px">Invoice not found.</div>';return}
 const c=calc(i),k=checks(i),tat=days(i.job_card_date,i.invoice_date);
 heroBand(`<p style="margin:16px 0 8px"><a href="#v-${esc(slug(i.reg))}" style="color:#fff">← ${esc(i.reg)}</a> · <a href="#invoices" style="color:#fff">All invoices</a></p>
 <h2 style="margin:0;font-size:40px">${esc(i.doc_type||'Invoice')} ${esc(i.invoice_no)}</h2><div class="meta"><span>${esc(fd(i.invoice_date))}</span><span>${esc(km(i.odometer))}</span><span>${esc(JC(i.job_card_type))} (${esc(i.job_card_type||'')})</span><span>${esc(i.workshop)}</span>${i.pms?'<span class="tag" style="background:#fff;color:#0b4f8a">Periodic service</span>':''}</div>
 <div class="kpis"><div><b>${esc(inr0(c.total))}</b><span>Total</span></div><div><b>${esc(inr0(c.spare))}</b><span>Spares (taxable)</span></div><div><b>${esc(inr0(c.lube))}</b><span>Lubes (taxable)</span></div><div><b>${esc(inr0(c.labour))}</b><span>Labour (taxable)</span></div><div><b>${esc(inr0(c.gst))}</b><span>GST</span></div><div><b>${tat==null?'—':tat}</b><span>Days in workshop</span></div></div>
 <div class="toolbar" style="margin-bottom:0"><a class="btn" href="#e-${esc(slug(i.invoice_no))}" style="display:inline-flex;align-items:center;text-decoration:none;background:#fff;color:#0b4f8a">Edit</a>${i.drive_file_id?`<a class="btn" target="_blank" rel="noopener" href="https://drive.google.com/file/d/${encodeURIComponent(i.drive_file_id)}/view" style="display:inline-flex;align-items:center;text-decoration:none;background:transparent;color:#fff;border-color:rgba(255,255,255,.5)">Open original</a>`:''}<button class="btn" id="del" style="background:transparent;color:#fff;border-color:rgba(255,255,255,.5)">Delete</button></div>`);
 $('#del').onclick=()=>ask(`Delete ${i.invoice_no}? This removes it from the ledger.`,'Delete',async()=>{if(!canEdit()){toast('Your login can view only');return}const {error}=await sb.from('invoices').delete().eq('id',i._id);if(error){toast('Could not delete: '+error.message);return}toast('Deleted');delete S.inv[slug(i.invoice_no)];location.hash='invoices';refresh()});
 const grp=kd=>(i.items||[]).filter(x=>(x.kind||'Spare')===kd);
 const hsn={};for(const x of i.items||[]){const h=(x.hsn||'—')+'|'+x.rate;const o=hsn[h]=hsn[h]||{hsn:x.hsn,rate:x.rate,tx:0,c:0,s:0,ig:0,t:0};o.tx+=N(x.taxable);o.c+=N(x.cgst);o.s+=N(x.sgst);o.ig+=N(x.igst);o.t+=N(x.total)}
 const ri=issuesFor(i),riMap=Object.fromEntries(ri.map(r=>[r.line.id,r]));lineFlags=riMap;
 app.innerHTML=`${ri.length?`<p style="margin-top:18px"><a href="#parts" class="tag r" style="font-size:14px;padding:6px 12px;text-decoration:none">${ri.length} line${ri.length>1?'s':''} charged above agreed or previous rate · ${esc(inr(ri.reduce((s,r)=>s+r.extra,0)))} extra</a></p>`:''}<div class="chk" style="margin-top:18px">${k.length?k.map(([lv,m])=>`<span class="tag ${lv}">${esc(m)}</span>`).join(''):'<span class="tag g">All lines tally with the invoice amount, GST rates and quantities</span>'}</div>
 <div class="grid2" style="margin-top:8px"><div class="card"><h3>Vehicle & job card</h3><div class="dl"><div><span>Vehicle</span><a href="#v-${esc(slug(i.reg))}">${esc(i.reg)}</a></div><div><span>Job card</span>${esc(i.job_card_no||'—')}</div><div><span>Job card date</span>${esc(fd(i.job_card_date))}</div><div><span>Job card type</span>${esc(i.job_card_type||'—')}</div><div><span>Odometer</span>${esc(km(i.odometer))}</div><div><span>Internal ref</span>${esc(i.internal_ref||'—')}</div><div><span>Prepared by / advisor</span>${esc(i.advisor||'—')}</div><div><span>Source file</span>${esc(i.source_file||'—')}</div></div></div>
 <div class="card"><h3>Parties</h3><div class="dl"><div><span>Service company (from file name)</span>${esc(coOf(i))}</div><div><span>Workshop on invoice</span>${esc(i.workshop)}</div><div><span>Workshop GSTIN</span>${esc(i.workshop_gstin||'—')}</div><div><span>Customer</span>${esc(i.customer)}</div><div><span>Customer GSTIN</span>${esc(i.customer_gstin||'—')}</div><div><span>Place of supply</span>${esc(i.place_of_supply||'—')}</div><div><span>Payment</span>${esc(i.payment_type||'—')}</div></div></div></div>
 <div class="grid2" style="margin-top:18px"><div class="card"><h3>Issues reported by driver / customer</h3>${(i.complaints||[]).length?`<ul>${i.complaints.map(x=>`<li>${esc(x.text)} <span class="tag ${x.status==='Fixed'?'g':x.status==='Not fixed'?'r':''}">${esc(x.status||'Recorded')}</span></li>`).join('')}</ul>`:'<p class="mut">None recorded on this invoice. Add them in Edit.</p>'}</div>
 <div class="card"><h3>Additional work found by service advisor</h3>${(i.findings||[]).length?`<ul>${i.findings.map(x=>`<li>${esc(x.text)} <span class="tag ${x.status==='Done'?'g':x.status==='Declined'?'':'w'}">${esc(x.status||'Open')}</span>${x.est?' '+esc(inr0(x.est)):''}</li>`).join('')}</ul>`:'<p class="mut">None recorded. Add them in Edit.</p>'}</div></div>
 ${i.notes?`<p class="card" style="margin-top:18px">${esc(i.notes)}</p>`:''}
 ${grp('Spare').length?`<h2>Spare parts (${grp('Spare').length})</h2>${lineTable(grp('Spare'))}`:''}
 ${grp('Lube').length?`<h2>Lubes & oils</h2>${lineTable(grp('Lube'))}`:''}
 ${grp('Labour').length?`<h2>Labour (${grp('Labour').length})</h2>${lineTable(grp('Labour'),true)}`:''}
 <h2>GST summary by HSN / SAC</h2><div class="scroll"><table class="stack"><thead><tr><th>HSN / SAC</th><th class="n">Rate</th><th class="n">Taxable</th><th class="n">CGST</th><th class="n">SGST</th><th class="n">IGST</th><th class="n">Total</th></tr></thead><tbody>${Object.values(hsn).sort((a,b)=>String(a.hsn).localeCompare(String(b.hsn))).map(o=>`<tr><td>${esc(o.hsn)}</td><td class="n">${esc(o.rate)}%</td><td class="n">${esc(inr(o.tx))}</td><td class="n">${esc(inr(o.c))}</td><td class="n">${esc(inr(o.s))}</td><td class="n">${esc(inr(o.ig))}</td><td class="n">${esc(inr(o.t))}</td></tr>`).join('')}<tr><td><b>Total</b></td><td></td><td class="n"><b>${esc(inr(c.taxable))}</b></td><td></td><td></td><td></td><td class="n"><b>${esc(inr(c.total))}</b></td></tr></tbody></table></div>`}
let lineFlags={};
function lineTable(rows,lab){return `<div class="scroll"><table class="stack"><thead><tr><th>#</th><th>${lab?'Labour code':'Part code'}</th><th>Description</th><th>Group</th><th>HSN/SAC</th><th class="n">GST %</th>${lab?'':'<th class="n">Qty</th>'}<th class="n">${lab?'Charge':'Rate'}</th><th class="n">Discount</th><th class="n">Taxable</th><th class="n">CGST</th><th class="n">SGST</th><th class="n">Total</th><th>Paid by</th>${lab?'':'<th>Warranty</th>'}</tr></thead><tbody>${rows.map((x,n)=>`<tr><td>${n+1}</td><td>${esc(x.code)}</td><td>${esc(x.desc)}</td><td>${esc(catOf(x))}</td><td>${esc(x.hsn)}</td><td class="n">${esc(x.rate)}</td>${lab?'':`<td class="n">${esc(x.qty)} ${esc(x.uom||'')}</td>`}<td class="n">${esc(inr(x.unit))}${lineFlags[x.id]?`<br><span class="tag r" title="Compared with ${esc(inr(lineFlags[x.id].ref))} (${lineFlags[x.id].basis==='agreed'?'agreed rate':'last rate paid'})">+${lineFlags[x.id].pct.toFixed(1)}% vs ${lineFlags[x.id].basis==='agreed'?'agreed':'last'}</span>`:''}</td><td class="n">${esc(inr(x.disc))}</td><td class="n">${esc(inr(x.taxable))}</td><td class="n">${esc(inr(x.cgst))}</td><td class="n">${esc(inr(x.sgst))}</td><td class="n"><b>${esc(inr(x.total))}</b></td><td>${esc(x.cover||'Paid')}</td>${lab?'':`<td>${esc([x.wty_months?x.wty_months+' mo':'',x.wty_km?km(x.wty_km):''].filter(Boolean).join(' / ')||'—')}</td>`}</tr>`).join('')}</tbody></table></div>`}

/* invoices list */
let F={q:'',reg:'',shop:'',cust:'',type:'',from:'',to:''};
function viewInvoices(){const L=invs();const opt=(arr,cur)=>['',...new Set(arr)].map(v=>`<option value="${esc(v)}" ${v===cur?'selected':''}>${esc(v||'All')}</option>`).join('');
 app.innerHTML=`<h2>Invoices</h2><div class="toolbar"><label>Search<input id="fq" value="${esc(F.q)}" placeholder="Invoice, part, job, complaint"></label><label>Vehicle<select id="freg">${opt(L.map(i=>i.reg),F.reg)}</select></label><label>Service company<select id="fshop">${opt(L.map(coOf),F.shop)}</select></label><label>Customer<select id="fcust">${opt(L.map(i=>i.customer),F.cust)}</select></label><label>Work type<select id="ftype">${opt(L.map(i=>JC(i.job_card_type)),F.type)}</select></label><label>From<input type="date" id="ffrom" value="${esc(F.from)}"></label><label>To<input type="date" id="fto" value="${esc(F.to)}"></label><a class="btn p" href="#new" style="display:inline-flex;align-items:center;text-decoration:none">Add invoice</a></div><div id="ilist"></div>`;
 const draw=()=>{const q=F.q.toLowerCase();const R=L.filter(i=>(!F.reg||i.reg===F.reg)&&(!F.shop||coOf(i)===F.shop)&&(!F.cust||i.customer===F.cust)&&(!F.type||JC(i.job_card_type)===F.type)&&(!F.from||i.invoice_date>=F.from)&&(!F.to||i.invoice_date<=F.to)&&(!q||JSON.stringify(i).toLowerCase().includes(q))).reverse();
  let tot=0;R.filter(counts).forEach(i=>tot+=calc(i).total);$('#ilist').innerHTML=`<p class="mut">${R.length} document${R.length===1?'':'s'} · ${esc(inr(tot))}</p>`+invTable(R)};
 [['fq','q','input'],['freg','reg','change'],['fshop','shop','change'],['fcust','cust','change'],['ftype','type','change'],['ffrom','from','change'],['fto','to','change']].forEach(([id,k,ev])=>$('#'+id).addEventListener(ev,e=>{F[k]=e.target.value;draw()}));draw()}

/* parts & rates */
/* ---------- rate check ---------- */
const lineKey=x=>x.kind==='Labour'?'L|'+slug(x.code)+'|'+slug(x.desc):slug(x.code)||'D|'+slug(x.desc);
const pmOf=x=>x.kind==='Labour'?null:(S.pm||{})[x.code]||null;
/* every line whose rate is above the agreed rate (or, with none agreed, above the last rate paid) */
function rateIssues(list){const out=[],last={};const L=[...(list||allInvs())].sort((a,b)=>String(a.invoice_date).localeCompare(String(b.invoice_date))||N(a.odometer)-N(b.odometer));
 for(const i of L)for(const x of i.items||[]){if(!N(x.unit)||(!x.code&&x.kind!=='Labour'))continue;const k=lineKey(x),pm=pmOf(x),tol=N(pm?.tolerance_pct??2)/100;
  let ref=null,basis='';if(pm&&pm.agreed_rate!=null){ref=N(pm.agreed_rate);basis='agreed'}else if(last[k]){ref=last[k].unit;basis='previous'}
  if(ref&&N(x.unit)>ref*(1+tol)+0.005){const qty=x.kind==='Labour'?1:N(x.qty)||1;out.push({inv:i,line:x,ref,basis,prev:last[k],pct:(N(x.unit)/ref-1)*100,extra:(N(x.unit)-ref)*qty})}
  last[k]={unit:N(x.unit),inv:i}}
 return out}
const issueKey=(i,x)=>(i._id||i.invoice_no)+'|'+x.id;
function issuesFor(inv){return rateIssues().filter(r=>r.inv===inv||r.inv.invoice_no===inv.invoice_no)}
async function savePm(row){const {error}=await sb.from('parts_master').upsert({...row,updated_at:new Date().toISOString()});if(error){toast('Could not save: '+error.message);return false}S.pm[row.code]={...(S.pm[row.code]||{}),...row};return true}

let PQ='',PF='all';
function viewParts(){const m={};for(const i of invs())for(const x of i.items||[]){if(x.kind==='Labour')continue;const k=slug(x.code)||x.desc;const o=m[k]=m[k]||{code:x.code,kind:x.kind,desc:x.desc,hsn:x.hsn,rate:x.rate,buys:[],cat:catOf(x)};o.buys.push({...x,inv:i})}
 for(const c in (S.pm||{})){const pm=S.pm[c];if(pm.kind!=='Labour'&&!m[slug(c)])m[slug(c)]={code:c,kind:pm.kind,desc:pm.description,hsn:pm.hsn,rate:pm.gst_rate,buys:[],cat:catOf({desc:pm.description,cat:pm.category})}}
 const rows=Object.values(m).map(o=>{o.buys.sort((a,b)=>String(a.inv.invoice_date).localeCompare(String(b.inv.invoice_date)));const rates=o.buys.map(b=>N(b.unit));o.last=o.buys[o.buys.length-1];o.min=rates.length?Math.min(...rates):null;o.max=rates.length?Math.max(...rates):null;o.qty=o.buys.reduce((s,b)=>s+N(b.qty),0);o.spend=o.buys.reduce((s,b)=>s+N(b.total),0);o.ch=rates.length>1&&rates[0]?(rates[rates.length-1]/rates[0]-1)*100:0;o.pm=S.pm?.[o.code]||null;
  o.agreed=o.pm?.agreed_rate!=null?N(o.pm.agreed_rate):null;o.tol=N(o.pm?.tolerance_pct??2);o.over=o.agreed!=null&&o.last&&N(o.last.unit)>o.agreed*(1+o.tol/100)+0.005;return o}).sort((a,b)=>b.spend-a.spend);
 const iss=rateIssues(invs()).filter(r=>r.line.kind!=='Labour'||true),extra=iss.reduce((s,r)=>s+r.extra,0),ed=canEdit(),noAgreed=rows.filter(o=>o.agreed==null&&o.last).length;
 app.innerHTML=`<h2>${iss.length?`${esc(inr0(extra))} paid above agreed or previous rates`:'Parts & rates'}</h2>
 <p class="mut" style="max-width:78ch">Set an <b>agreed rate</b> for a part and every invoice is checked against it. Where no rate is agreed yet, each purchase is checked against the last rate paid for that code. A line is flagged when it is more than the tolerance (2% unless you change it) above. Rates are net unit rates before GST.</p>
 ${iss.length?`<h3 style="margin-top:22px">Lines charged above rate (${iss.length})</h3><div class="scroll"><table class="stack"><thead><tr><th>Invoice</th><th>Vehicle</th><th>Code</th><th>Part / job</th><th class="n">Paid rate</th><th class="n">Compared with</th><th class="n">Up by</th><th class="n">Extra paid</th></tr></thead><tbody>${[...iss].sort((a,b)=>b.extra-a.extra).map(r=>`<tr><td><a href="#i-${esc(slug(r.inv.invoice_no))}">${esc(fd(r.inv.invoice_date))}</a> <span class="mut">${esc(r.inv.invoice_no)}</span></td><td>${esc(r.inv.reg)}</td><td>${esc(r.line.code)}</td><td>${esc(r.line.desc)}${r.line.kind==='Labour'?' <span class="tag">Labour</span>':''}</td><td class="n">${esc(inr(r.line.unit))}</td><td class="n">${esc(inr(r.ref))} <span class="tag ${r.basis==='agreed'?'b':''}">${r.basis==='agreed'?'agreed':'last paid '+esc(r.prev?fd(r.prev.inv.invoice_date):'')}</span></td><td class="n" style="color:var(--red)">+${r.pct.toFixed(1)}%</td><td class="n"><b>${esc(inr(r.extra))}</b></td></tr>`).join('')}</tbody></table></div>`:'<p class="tag g" style="margin-top:14px">No line is above its agreed or previous rate.</p>'}
 <h3 style="margin-top:28px">Parts master</h3>
 <div class="toolbar"><label>Search part code or name<input id="pq" value="${esc(PQ)}"></label><label style="flex:0 1 200px">Show<select id="pf">${[['all','All parts'],['over','Latest above agreed'],['none','No agreed rate'],['up','Rate went up']].map(([v,t])=>`<option value="${v}" ${PF===v?'selected':''}>${t}</option>`).join('')}</select></label>${ed&&noAgreed?`<button class="btn" id="pbase">Use latest paid as agreed for ${noAgreed} part${noAgreed>1?'s':''}</button>`:''}<button class="btn" id="pcsv">Export parts CSV</button></div><div id="plist"></div>`;
 const draw=()=>{const q=PQ.toLowerCase();const R=rows.filter(o=>(!q||(o.code+' '+o.desc+' '+o.cat).toLowerCase().includes(q))&&(PF==='all'||(PF==='over'&&o.over)||(PF==='none'&&o.agreed==null)||(PF==='up'&&o.ch>0.5)));
  $('#plist').innerHTML=R.length?`<div class="scroll"><table class="stack"><thead><tr><th>Code</th><th>Part</th><th>Group</th><th>HSN</th><th class="n">GST %</th><th class="n">Bought</th><th class="n">Latest rate</th><th class="n">Lowest</th><th class="n">Highest</th><th class="n">Change</th><th class="n">Agreed rate</th><th class="n">Tolerance %</th><th>Status</th><th class="n">Spent</th><th>Last bought</th></tr></thead><tbody>${R.map(o=>`<tr><td>${esc(o.code)}</td><td>${esc(o.desc)}${o.kind==='Lube'?' <span class="tag">Lube</span>':''}</td><td>${esc(o.cat)}</td><td>${esc(o.hsn)}</td><td class="n">${esc(o.rate??'')}</td><td class="n">${o.buys.length}× · ${esc(r2(o.qty))}</td><td class="n">${o.last?esc(inr(o.last.unit)):'—'}</td><td class="n">${o.min!=null?esc(inr(o.min)):'—'}</td><td class="n">${o.max!=null?esc(inr(o.max)):'—'}</td><td class="n" style="color:${o.ch>0.5?'var(--red)':'inherit'}">${o.ch?(o.ch>0?'+':'')+o.ch.toFixed(1)+'%':'—'}</td>
   <td class="n">${ed&&o.code?`<input data-ag="${esc(o.code)}" type="number" step="0.01" min="0" value="${esc(o.agreed??'')}" placeholder="not set" style="width:110px;text-align:right;padding:6px 8px">`:esc(o.agreed!=null?inr(o.agreed):'—')}</td>
   <td class="n">${ed&&o.code?`<input data-tol="${esc(o.code)}" type="number" step="0.5" min="0" value="${esc(o.tol)}" style="width:70px;text-align:right;padding:6px 8px">`:esc(o.tol)}</td>
   <td>${o.agreed==null?'<span class="tag">not agreed</span>':o.over?'<span class="tag r">above agreed</span>':'<span class="tag g">within</span>'}</td><td class="n"><b>${esc(inr0(o.spend))}</b></td><td>${o.last?`<a href="#i-${esc(slug(o.last.inv.invoice_no))}">${esc(fd(o.last.inv.invoice_date))}</a> · ${esc(o.last.inv.reg)}`:'—'}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">No parts match.</div>'};
 const rowOf=c=>rows.find(o=>o.code===c);
 const base=o=>({code:o.code,kind:o.kind==='Lube'?'Lube':'Spare',description:o.desc,hsn:o.hsn||null,gst_rate:o.rate??null,agreed_rate:o.agreed,tolerance_pct:o.tol});
 $('#plist').addEventListener('change',async e=>{const t=e.target;const c=t.dataset.ag||t.dataset.tol;if(!c)return;const o=rowOf(c);if(!o)return;
  if(t.dataset.ag!==undefined){const v=t.value===''?null:r2(t.value);if(await savePm({...base(o),agreed_rate:v})){toast(v==null?'Agreed rate cleared':'Agreed rate saved');viewParts()}}
  else{const v=t.value===''?2:N(t.value);if(await savePm({...base(o),tolerance_pct:v})){toast('Tolerance saved');viewParts()}}});
 $('#pbase')&&($('#pbase').onclick=()=>ask(`Set the agreed rate of ${noAgreed} part${noAgreed>1?'s':''} to the rate last paid? You can change any of them afterwards.`,'Set rates',async()=>{const list=rows.filter(o=>o.agreed==null&&o.last).map(o=>({...base(o),agreed_rate:r2(o.last.unit),updated_at:new Date().toISOString()}));const {error}=await sb.from('parts_master').upsert(list);toast(error?'Could not save: '+error.message:'Agreed rates set for '+list.length+' parts');refresh()}));
 $('#pq').addEventListener('input',e=>{PQ=e.target.value;draw()});$('#pf').onchange=e=>{PF=e.target.value;draw()};$('#pcsv').onclick=()=>exportLines('Spare');draw()}

function viewLabour(){const m={};for(const i of invs())for(const x of i.items||[]){if(x.kind!=='Labour')continue;const k=slug(x.code)+'|'+x.desc;const o=m[k]=m[k]||{code:x.code,desc:x.desc,jobs:[]};o.jobs.push({...x,inv:i})}
 const rows=Object.values(m).map(o=>({...o,spend:o.jobs.reduce((s,j)=>s+N(j.total),0),last:o.jobs[o.jobs.length-1]})).sort((a,b)=>b.spend-a.spend);
 const tot=rows.reduce((s,o)=>s+o.spend,0);const mx=rows[0]?.spend||1;
 app.innerHTML=`<h2>Labour: ${esc(inr0(tot))} across ${rows.reduce((s,o)=>s+o.jobs.length,0)} jobs</h2><div style="max-width:900px">${rows.slice(0,10).map(o=>`<div class="bar"><span>${esc(o.desc)}</span><i style="width:${o.spend/mx*100}%"></i><b>${esc(inr0(o.spend))}</b></div>`).join('')}</div>
 <div class="toolbar"><button class="btn" id="lcsv">Export labour CSV</button></div>
 <div class="scroll"><table class="stack"><thead><tr><th>Labour code</th><th>Job</th><th class="n">Times</th><th class="n">Latest charge</th><th class="n">Total with GST</th><th>Last done</th></tr></thead><tbody>${rows.map(o=>`<tr><td>${esc(o.code)}</td><td>${esc(o.desc)}</td><td class="n">${o.jobs.length}</td><td class="n">${esc(inr(o.last.unit))}</td><td class="n"><b>${esc(inr(o.spend))}</b></td><td><a href="#i-${esc(slug(o.last.inv.invoice_no))}">${esc(fd(o.last.inv.invoice_date))}</a> · ${esc(o.last.inv.reg)}</td></tr>`).join('')}</tbody></table></div>`;
 $('#lcsv').onclick=()=>exportLines('Labour')}

let GF={from:'',to:'',shop:''};
function viewGst(){const L=invs().filter(i=>i.doc_type!=='Proforma');
 app.innerHTML=`<h2>GST on tax invoices</h2><p class="mut">Proformas are left out here because they carry no input tax credit.</p><div class="toolbar"><label>Workshop GSTIN<select id="gs">${['',...new Set(L.map(i=>i.workshop_gstin))].map(v=>`<option value="${esc(v)}" ${v===GF.shop?'selected':''}>${esc(v||'All')}</option>`).join('')}</select></label><label>From<input type="date" id="gf" value="${esc(GF.from)}"></label><label>To<input type="date" id="gt" value="${esc(GF.to)}"></label></div><div id="gout"></div>`;
 const draw=()=>{const R=L.filter(i=>(!GF.shop||i.workshop_gstin===GF.shop)&&(!GF.from||i.invoice_date>=GF.from)&&(!GF.to||i.invoice_date<=GF.to));
  const h={},mo={};let T={tx:0,c:0,s:0,ig:0,t:0};for(const i of R)for(const x of i.items||[]){const k=(x.hsn||'—')+'|'+x.rate;const o=h[k]=h[k]||{hsn:x.hsn,rate:x.rate,tx:0,c:0,s:0,ig:0,t:0};const ym=String(i.invoice_date).slice(0,7);const p=mo[ym]=mo[ym]||{tx:0,g:0,t:0,n:new Set()};
   for(const [a,b] of [['tx','taxable'],['c','cgst'],['s','sgst'],['ig','igst'],['t','total']]){o[a]+=N(x[b]);T[a]+=N(x[b])}p.tx+=N(x.taxable);p.g+=N(x.cgst)+N(x.sgst)+N(x.igst);p.t+=N(x.total);p.n.add(i.invoice_no)}
  $('#gout').innerHTML=`<div class="grid2"><div class="card"><h3>${esc(inr(T.c+T.s+T.ig))} GST on ${esc(inr(T.tx))} taxable</h3><div class="dl"><div><span>CGST</span>${esc(inr(T.c))}</div><div><span>SGST</span>${esc(inr(T.s))}</div><div><span>IGST</span>${esc(inr(T.ig))}</div><div><span>Invoices</span>${R.length}</div></div></div></div>
  <h3 style="margin-top:22px">By HSN / SAC and rate</h3><div class="scroll"><table class="stack"><thead><tr><th>HSN / SAC</th><th class="n">Rate</th><th class="n">Taxable</th><th class="n">CGST</th><th class="n">SGST</th><th class="n">IGST</th><th class="n">Total</th></tr></thead><tbody>${Object.values(h).sort((a,b)=>b.tx-a.tx).map(o=>`<tr><td>${esc(o.hsn)}</td><td class="n">${esc(o.rate)}%</td><td class="n">${esc(inr(o.tx))}</td><td class="n">${esc(inr(o.c))}</td><td class="n">${esc(inr(o.s))}</td><td class="n">${esc(inr(o.ig))}</td><td class="n">${esc(inr(o.t))}</td></tr>`).join('')}</tbody></table></div>
  <h3 style="margin-top:22px">By month</h3><div class="scroll"><table class="stack"><thead><tr><th>Month</th><th class="n">Invoices</th><th class="n">Taxable</th><th class="n">GST</th><th class="n">Total</th></tr></thead><tbody>${Object.entries(mo).sort().map(([k,p])=>`<tr><td>${esc(pd(k+'-01').toLocaleDateString('en-IN',{month:'short',year:'numeric'}))}</td><td class="n">${p.n.size}</td><td class="n">${esc(inr(p.tx))}</td><td class="n">${esc(inr(p.g))}</td><td class="n">${esc(inr(p.t))}</td></tr>`).join('')}</tbody></table></div>`};
 $('#gs').onchange=e=>{GF.shop=e.target.value;draw()};$('#gf').onchange=e=>{GF.from=e.target.value;draw()};$('#gt').onchange=e=>{GF.to=e.target.value;draw()};draw()}

/* setup */
function viewSetup(){const jc=S.set.jc_types||{};const codes=[...new Set([...Object.keys(jc),...invs().map(i=>i.job_card_type).filter(Boolean)])];
 app.innerHTML=`<h2>Setup</h2><div class="grid2"><div class="card"><h3>Job card types</h3><p class="mut" style="font-size:14px">Name each dealer job card code the way you want it shown.</p><div class="form" id="jcf">${codes.map(c=>`<label>${esc(c)}<input data-jc="${esc(c)}" value="${esc(jc[c]||'')}"></label>`).join('')}</div>
 <div class="form" style="margin-top:10px"><label>New code<input id="njc" placeholder="e.g. ZS01"></label><label>Its name<input id="njn"></label></div></div>
 <div class="card"><h3>Default periodic service interval</h3><p class="mut" style="font-size:14px">Used for vehicles that have no interval of their own. Take it from the maker's service schedule.</p><div class="form"><label>Every (km)<input type="number" id="pk" value="${esc(S.set.pms_km??'')}"></label><label>Or every (days)<input type="number" id="pdy" value="${esc(S.set.pms_days??'')}"></label></div>
 <label style="display:flex;gap:10px;align-items:center;margin-top:14px"><input type="checkbox" id="ipf" style="width:22px;height:22px" ${S.set.include_proforma!==false?'checked':''}> Count proforma invoices in spend totals</label></div></div>
 <div class="toolbar"><button class="btn p" id="sset">Save setup</button></div>
 <h2>Export & backup</h2><div class="toolbar"><button class="btn" id="x1">All lines CSV</button><button class="btn" id="x2">Invoices CSV</button><button class="btn" id="x3">Full backup (JSON)</button><label style="flex:0 1 260px">Restore from backup<input type="file" id="x4" accept=".json,application/json"></label></div>`;
 $('#sset').onclick=async()=>{const m={...jc};document.querySelectorAll('[data-jc]').forEach(x=>{if(x.value.trim())m[x.dataset.jc]=x.value.trim()});const nc=$('#njc').value.trim().toUpperCase();if(nc)m[nc]=$('#njn').value.trim()||nc;
  const d={...S.set,jc_types:m,pms_km:$('#pk').value?N($('#pk').value):null,pms_days:$('#pdy').value?N($('#pdy').value):null,include_proforma:$('#ipf').checked};if(!canEdit()){toast('Your login can view only');return}const r1=await sb.from('job_card_types').upsert(Object.entries(m).map(([code,label])=>({code,label})));const r2=await sb.from('settings').upsert([{key:'pms_km',value:d.pms_km},{key:'pms_days',value:d.pms_days},{key:'include_proforma',value:d.include_proforma}]);if(r1.error||r2.error){toast('Could not save: '+(r1.error||r2.error).message);return}toast('Setup saved');refresh()};
 $('#x1').onclick=()=>exportLines();$('#x2').onclick=exportInv;$('#x3').onclick=()=>download('service-ledger-backup-'+today()+'.json',JSON.stringify({invoices:invs(),vehicles:Object.values(S.veh),settings:S.set},null,1),'application/json');
 $('#x4').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const j=JSON.parse(await f.text());ask(`Restore ${j.invoices?.length||0} invoices and ${j.vehicles?.length||0} vehicles? Matching ones are overwritten.`,'Restore',async()=>{let n=0;for(const v of j.vehicles||[]){const{_id,...rest}=v;await sb.rpc('save_vehicle',{p:rest})}for(const i of j.invoices||[]){const ex=S.inv[slug(i.invoice_no)];const{error}=await sb.rpc('save_invoice',{p:{...i,id:ex?ex._id:null}});if(!error)n++}toast('Restored '+n+' invoices');refresh()})}catch(err){toast('That file is not a ledger backup')}}}

/* exports */
function download(name,text,type){const u=URL.createObjectURL(new Blob([type.includes('csv')?'\ufeff'+text:text],{type}));const a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)}
const csv=rows=>rows.map(r=>r.map(v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}).join(',')).join('\n');
function exportLines(kind){const rows=[['Invoice no','Type','Date','Vehicle','Odometer','Workshop','Customer','Job card type','Line kind','Code','Description','Group','HSN/SAC','GST %','Qty','UoM','Rate','Discount','Taxable','CGST','SGST','IGST','Cess','Total','Paid by','Warranty months','Warranty km']];
 for(const i of invs())for(const x of i.items||[]){if(kind==='Spare'&&x.kind==='Labour')continue;if(kind==='Labour'&&x.kind!=='Labour')continue;rows.push([i.invoice_no,i.doc_type,i.invoice_date,i.reg,i.odometer,i.workshop,i.customer,JC(i.job_card_type),x.kind,x.code,x.desc,catOf(x),x.hsn,x.rate,x.qty,x.uom,x.unit,x.disc,x.taxable,x.cgst,x.sgst,x.igst,x.cess,x.total,x.cover,x.wty_months,x.wty_km])}
 download(`service-lines-${kind||'all'}-${today()}.csv`,csv(rows),'text/csv')}
function exportInv(){const rows=[['Invoice no','Type','Date','Job card no','Job card date','Days in shop','Job card type','Work type','Vehicle','Odometer','Workshop','Workshop GSTIN','Customer','Customer GSTIN','Spares taxable','Lubes taxable','Labour taxable','GST','Total','Invoice amount','Periodic service','Complaints','Advisor findings']];
 for(const i of invs()){const c=calc(i);rows.push([i.invoice_no,i.doc_type,i.invoice_date,i.job_card_no,i.job_card_date,days(i.job_card_date,i.invoice_date),i.job_card_type,JC(i.job_card_type),i.reg,i.odometer,i.workshop,i.workshop_gstin,i.customer,i.customer_gstin,c.spare,c.lube,c.labour,c.gst,c.total,i.invoice_amount,i.pms?'Yes':'No',(i.complaints||[]).map(x=>x.text+' ['+(x.status||'')+']').join('; '),(i.findings||[]).map(x=>x.text+' ['+(x.status||'')+']').join('; ')])}
 download('service-invoices-'+today()+'.csv',csv(rows),'text/csv')}

/* save */
async function rpc(fn,p,msg){if(!canEdit()){toast('Your login can view only');return null}
 if(!navigator.onLine){toast('You are offline. Connect to save.');return null}
 const {data,error}=await sb.rpc(fn,{p:JSON.parse(JSON.stringify(p))});if(error){toast('Could not save: '+error.message);return null}toast(msg||'Saved');return data??true}

/* vehicle editor */
function editVehicle(v){const x=v||{};const f=[['reg','Registration no'],['make','Make'],['model','Model'],['chassis','Chassis no'],['engine','Engine no'],['sale_date','Sale date','date'],['owner','Owner company'],['owner_gstin','Owner GSTIN'],['driver','Driver / contact'],['warranty_months','Vehicle warranty (months)','number'],['warranty_km','Vehicle warranty (km)','number'],['pms_km','Periodic service every (km)','number'],['pms_days','Periodic service every (days)','number']];
 modal(`<h3>${v?'Edit vehicle':'Add vehicle'}</h3><div class="form" style="max-height:60vh;overflow:auto;padding:2px">${f.map(([k,l,t])=>`<label>${l}<input data-k="${k}" type="${t||'text'}" value="${esc(x[k]??'')}" ${k==='reg'&&v?'readonly':''}></label>`).join('')}<label style="grid-column:1/-1">Notes<textarea data-k="notes" rows="2">${esc(x.notes||'')}</textarea></label></div><div class="toolbar" style="justify-content:flex-end">${v&&v._id&&S.role==='admin'?'<button class="btn d" id="mdel" style="margin-right:auto">Delete vehicle</button>':''}<button class="btn" id="mn">Cancel</button><button class="btn p" id="my">Save vehicle</button></div>`,b=>{
 b.querySelector('#mn').onclick=closeModal;const md=b.querySelector('#mdel');if(md)md.onclick=()=>deleteVehicle(v);b.querySelector('#my').onclick=async()=>{const d={...x};b.querySelectorAll('[data-k]').forEach(i=>{d[i.dataset.k]=i.type==='number'?(i.value===''?null:N(i.value)):i.value.trim()});d.reg=d.reg.toUpperCase().replace(/\s+/g,'');if(!d.reg){toast('Registration no is needed');return}
  if(await rpc('save_vehicle',d,'Vehicle saved')!=null){closeModal();await refresh();if(!v)location.hash='v-'+slug(d.reg)}}})}

/* delete a vehicle: admin only, and only once nothing else points at it */
function deleteVehicle(v){if(S.role!=='admin'){toast('Only an admin can delete a vehicle');return}
 const k=slug(v.reg),same=r=>slug(r.reg)===k;
 const nInv=Object.values(S.inv||{}).filter(same).length,nEst=(S.est||[]).filter(same).length,nFuel=(S.fuel||[]).filter(same).length,nWc=(S.wc||[]).filter(same).length;
 const left=[[nInv,'invoice'],[nEst,'estimate'],[nFuel,'fuel entry','fuel entries'],[nWc,'warranty claim']].filter(x=>x[0]).map(([n,a,b])=>n+' '+(n===1?a:(b||a+'s')));
 closeModal();
 if(left.length){modal(`<h3>${esc(v.reg)} can't be deleted yet</h3><p>It still has ${esc(left.join(', '))}. Delete those first, then delete the vehicle.</p><div class="toolbar" style="justify-content:flex-end"><button class="btn p" id="my">OK</button></div>`,b=>{b.querySelector('#my').onclick=closeModal});return}
 ask(`Delete vehicle ${v.reg}? This cannot be undone.`,'Delete',async()=>{if(!navigator.onLine){toast('You are offline. Connect to delete.');return}
  const {data,error}=await sb.from('vehicles').delete().eq('id',v._id).select('id');
  if(error){toast('Could not delete: '+error.message);return}
  if(!data||!data.length){toast('Could not delete: the database did not allow it for your login');return}
  toast('Vehicle deleted');delete S.veh[k];location.hash='fleet';refresh()})}

/* invoice editor */
const blankLine=k=>({id:'L'+Math.random().toString(36).slice(2,8),kind:k||'Spare',code:'',desc:'',hsn:k==='Labour'?'998714':'',rate:18,qty:1,uom:k==='Labour'?'JOB':'NOS',unit:0,disc:0,taxable:0,cgst:0,sgst:0,igst:0,cess:0,total:0,cover:'Paid',cat:'',wty_months:null,wty_km:null});
function editInvoice(no){const src=no?S.inv[no]:null;if(no&&!src){app.innerHTML='<div class="empty">Invoice not found.</div>';return}
 const last=invs().slice(-1)[0]||{};const reg=newFor||last.reg||'';newFor=null;const vv=S.veh[slug(reg)]||{};
 const D=src?JSON.parse(JSON.stringify(src)):{company:CO.startsWith('w:')?CO.slice(2):(last.company||''),invoice_no:'',doc_type:'Tax Invoice',invoice_date:today(),job_card_no:'',job_card_date:today(),job_card_type:'',internal_ref:'',odometer:null,reg,workshop:last.workshop||'',workshop_gstin:last.workshop_gstin||'',customer:vv.owner||last.customer||'',customer_gstin:vv.owner_gstin||last.customer_gstin||'',place_of_supply:last.place_of_supply||'',payment_type:'',invoice_amount:null,advisor:'',complaints:[],findings:[],pms:false,notes:'',source_file:'',source_asset:'',items:[],created:today()};
 if(!D.company)D.company=coOf(D);
 const fromInbox=!src&&newFrom?newFrom:null;newFrom=null;if(fromInbox){D.company=fromInbox.company||D.company;D.source_file=fromInbox.file_name||'';D.drive_file_id=fromInbox.drive_file_id;D.notes='Entered by hand from '+(fromInbox.file_name||'the PDF')}
 editing=D;
 const H=[['invoice_no','Invoice / proforma no'],['doc_type','Document type','sel',['Tax Invoice','Proforma','Estimate','Credit note']],['invoice_date','Invoice date','date'],['reg','Vehicle reg no','list'],['odometer','Odometer (km)','number'],['job_card_no','Job card no'],['job_card_date','Job card date (vehicle in)','date'],['job_card_type','Job card type','jc'],['company','Service company (file name)','cos'],['workshop','Workshop / service centre','shops'],['workshop_gstin','Workshop GSTIN'],['customer','Customer company','custs'],['customer_gstin','Customer GSTIN'],['place_of_supply','Place of supply'],['payment_type','Payment type'],['internal_ref','Internal ref no'],['advisor','Service advisor / prepared by'],['invoice_amount','Invoice amount printed (₹)','number']];
 app.innerHTML=`<h2>${src?'Edit '+esc(src.invoice_no):'Add invoice'}</h2>${D.drive_file_id?`<p><a class="btn" style="display:inline-flex;align-items:center;text-decoration:none" target="_blank" rel="noopener" href="https://drive.google.com/file/d/${encodeURIComponent(D.drive_file_id)}/view">Open the PDF beside this form</a></p>`:''}

 <div class="form">${H.map(([k,l,t,o])=>`<label>${l}${t==='sel'?`<select data-h="${k}">${o.map(x=>`<option ${D[k]===x?'selected':''}>${x}</option>`).join('')}</select>`:`<input data-h="${k}" type="${t==='date'||t==='number'?t:'text'}" ${t==='number'?'step="any"':''} value="${esc(D[k]??'')}" ${['list','jc','shops','custs','cos'].includes(t)?`list="dl-${t}"`:''}>`}</label>`).join('')}</div>
 <datalist id="dl-list">${vehicles().map(v=>`<option value="${esc(v.reg)}">`).join('')}</datalist><datalist id="dl-jc">${Object.entries(S.set.jc_types||{}).map(([k,v])=>`<option value="${esc(k)}">${esc(v)}</option>`).join('')}</datalist><datalist id="dl-shops">${[...new Set(invs().map(i=>i.workshop))].map(v=>`<option value="${esc(v)}">`).join('')}</datalist><datalist id="dl-cos">${[...new Set(allInvs().map(coOf).filter(Boolean))].map(v=>`<option value="${esc(v)}">`).join('')}</datalist><datalist id="dl-custs">${[...new Set(invs().map(i=>i.customer))].map(v=>`<option value="${esc(v)}">`).join('')}</datalist>
 <label style="display:flex;gap:10px;align-items:center;margin-top:14px;font-weight:600"><input type="checkbox" id="pmsck" style="width:22px;height:22px" ${D.pms?'checked':''}> This visit was a periodic service (PMS)</label>
 <div class="grid2" style="margin-top:18px"><div><h3>Issues reported by driver / customer</h3><div class="flist" id="cl"></div><button class="btn" id="addc" style="margin-top:8px">Add issue</button></div>
 <div><h3>Additional work found by service advisor</h3><div class="flist" id="fl"></div><button class="btn" id="addf" style="margin-top:8px">Add finding</button></div></div>
 <h2>Lines</h2><p class="mut" style="font-size:14px;margin-top:-6px">Taxable, GST and total work out from rate, quantity, discount and GST % as you type; overwrite them to match the printed invoice if it differs.</p>
 <div class="scroll"><table class="ed"><thead><tr><th>Kind</th><th>Code</th><th>Description</th><th>Group</th><th>HSN/SAC</th><th>GST %</th><th>Qty</th><th>UoM</th><th>Rate</th><th>Disc</th><th>Taxable</th><th>CGST</th><th>SGST</th><th>IGST</th><th>Total</th><th>Paid by</th><th>Wty months</th><th>Wty km</th><th></th></tr></thead><tbody id="lines"></tbody></table></div>
 <div class="toolbar"><button class="btn" data-add="Spare">Add part</button><button class="btn" data-add="Lube">Add lube / oil</button><button class="btn" data-add="Labour">Add labour</button></div>
 <p id="etot" style="font-weight:600"></p>
 <label style="display:grid;gap:3px;font-size:13px;color:var(--mut)">Notes<textarea id="notes" rows="3">${esc(D.notes||'')}</textarea></label>
 <div class="toolbar" style="justify-content:flex-end;position:sticky;bottom:0;background:var(--bg);padding:10px 0;border-top:1px solid var(--line)"><a class="btn" href="${src?'#i-'+esc(slug(src.invoice_no)):'#invoices'}" style="display:inline-flex;align-items:center;text-decoration:none">Cancel</a><button class="btn p" id="esave">Save invoice</button></div>`;
 const CAT=['',...CATS.map(c=>c[0]),'Other'],COV=['Paid','Warranty','AMC','FOC','Goodwill','Insurance'];
 const cell=(x,k,t='text',w)=>`<input data-f="${k}" type="${t}" ${t==='number'?'step="any"':''} value="${esc(x[k]??'')}" ${w?`style="width:${w}px"`:''}>`;
 const drawLines=()=>{$('#lines').innerHTML=D.items.map((x,n)=>`<tr data-n="${n}"><td><select data-f="kind">${['Spare','Lube','Labour'].map(k=>`<option ${x.kind===k?'selected':''}>${k}</option>`).join('')}</select></td><td class="code">${cell(x,'code')}</td><td class="desc">${cell(x,'desc')}</td><td><select data-f="cat">${CAT.map(c=>`<option value="${esc(c)}" ${x.cat===c?'selected':''}>${esc(c||'Auto: '+catOf({desc:x.desc}))}</option>`).join('')}</select></td><td>${cell(x,'hsn','text',100)}</td><td>${cell(x,'rate','number',70)}</td><td>${cell(x,'qty','number',70)}</td><td>${cell(x,'uom','text',70)}</td><td>${cell(x,'unit','number',100)}</td><td>${cell(x,'disc','number',80)}</td><td>${cell(x,'taxable','number',100)}</td><td>${cell(x,'cgst','number',90)}</td><td>${cell(x,'sgst','number',90)}</td><td>${cell(x,'igst','number',80)}</td><td>${cell(x,'total','number',110)}</td><td><select data-f="cover">${COV.map(c=>`<option ${x.cover===c?'selected':''}>${c}</option>`).join('')}</select></td><td>${cell(x,'wty_months','number',70)}</td><td>${cell(x,'wty_km','number',90)}</td><td><button class="btn d" data-del="${n}" aria-label="Remove line" style="min-height:36px;padding:0 10px">✕</button></td></tr>`).join('');tot()};
 const tot=()=>{const c=calc(D);$('#etot').textContent=`${D.items.length} lines · taxable ${inr(c.taxable)} · GST ${inr(c.gst)} · total ${inr(c.total)}`+(D.invoice_amount?` · printed amount ${inr(D.invoice_amount)}${Math.abs(c.total-N(D.invoice_amount))>0.05?' — does not tally':' — tallies'}`:'')};
 $('#lines').addEventListener('input',e=>{const tr=e.target.closest('tr');const x=D.items[tr.dataset.n],f=e.target.dataset.f;if(!f)return;const num=['rate','qty','unit','disc','taxable','cgst','sgst','igst','total','wty_months','wty_km'].includes(f);x[f]=num?(e.target.value===''?(f.startsWith('wty')?null:0):N(e.target.value)):e.target.value;
  if(['rate','qty','unit','disc','kind'].includes(f)){x.taxable=r2((x.kind==='Labour'?N(x.unit):N(x.unit)*N(x.qty))-N(x.disc));const inter=N(x.igst)>0;const g=x.taxable*N(x.rate)/100;if(inter)x.igst=r2(g);else{x.cgst=r2(g/2);x.sgst=r2(g/2)}x.total=r2(x.taxable+N(x.cgst)+N(x.sgst)+N(x.igst)+N(x.cess));
   for(const k of ['taxable','cgst','sgst','igst','total']){const el=tr.querySelector(`[data-f="${k}"]`);if(el!==e.target)el.value=x[k]}}
  else if(['taxable','cgst','sgst','igst'].includes(f)){x.total=r2(N(x.taxable)+N(x.cgst)+N(x.sgst)+N(x.igst)+N(x.cess));tr.querySelector('[data-f="total"]').value=x.total}
  tot()});
 $('#lines').addEventListener('change',e=>{if(e.target.dataset.f==='kind'){drawLines()}});
 $('#lines').addEventListener('click',e=>{const b=e.target.closest('[data-del]');if(b){D.items.splice(N(b.dataset.del),1);drawLines()}});
 document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{D.items.push(blankLine(b.dataset.add));drawLines();const r=$('#lines').lastElementChild;r&&r.querySelector('[data-f="code"]').focus()});
 const drawList=(id,arr,stats,ph)=>{$(id).innerHTML=arr.map((x,n)=>`<div class="frow" data-n="${n}"><input data-f="text" value="${esc(x.text)}" placeholder="${ph}"><select data-f="status">${stats.map(s=>`<option ${x.status===s?'selected':''}>${s}</option>`).join('')}</select>${id==='#fl'?`<input data-f="est" type="number" step="any" placeholder="Estimate ₹" value="${esc(x.est??'')}">`:'<span></span>'}<button class="btn d" data-x="${n}" aria-label="Remove" style="padding:0">✕</button></div>`).join('')||'<p class="mut" style="margin:0;font-size:14px">None yet.</p>'};
 const lists=[['#cl',D.complaints,['Recorded','Fixed','Not fixed','Pending'],'What the driver reported'],['#fl',D.findings,['Open','Approved','Done','Deferred','Declined'],'What the advisor found']];
 for(const [id,arr,st,ph] of lists){drawList(id,arr,st,ph);$(id).addEventListener('input',e=>{const r=e.target.closest('.frow');if(!r)return;const f=e.target.dataset.f;arr[r.dataset.n][f]=f==='est'?(e.target.value===''?null:N(e.target.value)):e.target.value});$(id).addEventListener('change',e=>{const r=e.target.closest('.frow');if(r&&e.target.dataset.f==='status')arr[r.dataset.n].status=e.target.value});$(id).addEventListener('click',e=>{const b=e.target.closest('[data-x]');if(b){arr.splice(N(b.dataset.x),1);drawList(id,arr,st,ph)}})}
 $('#addc').onclick=()=>{D.complaints.push({text:'',status:'Recorded'});drawList(...lists[0]);$('#cl').lastElementChild.querySelector('input').focus()};
 $('#addf').onclick=()=>{D.findings.push({text:'',status:'Open',est:null});drawList(...lists[1]);$('#fl').lastElementChild.querySelector('input').focus()};
 document.querySelectorAll('[data-h]').forEach(el=>el.addEventListener('input',()=>{const k=el.dataset.h;D[k]=el.type==='number'?(el.value===''?null:N(el.value)):el.value;if(k==='invoice_amount')tot();if(k==='reg'){const v=S.veh[slug(el.value)];if(v&&!D.customer){D.customer=v.owner||'';$('[data-h="customer"]').value=D.customer}}}));
 $('#pmsck').onchange=e=>D.pms=e.target.checked;$('#notes').oninput=e=>D.notes=e.target.value;
 drawLines();
 $('#esave').onclick=async()=>{D.invoice_no=String(D.invoice_no||'').trim();D.reg=String(D.reg||'').toUpperCase().replace(/\s+/g,'');
  if(!D.invoice_no||!D.reg||!D.invoice_date){toast('Invoice no, vehicle and invoice date are needed');return}
  const id=slug(D.invoice_no);if(!id){toast('Invoice no needs letters or digits');return}
  if(!src&&S.inv[id]){toast('An invoice with this number is already saved');return}
  if(D.invoice_amount==null)D.invoice_amount=calc(D).total;D.updated=today();
  if(src&&slug(src.invoice_no)!==id&&S.inv[id]){toast('An invoice with this number is already saved');return}
  const btn=$('#esave');btn.disabled=true;btn.textContent='Saving…';
  const r=await rpc('save_invoice',{...D,id:src?src._id:null},'Invoice saved');btn.disabled=false;btn.textContent='Save invoice';if(r==null)return;
  editing=null;D._id=r;if(fromInbox)await sb.from('inbox').update({status:'saved',invoice_id:r,message:'Entered by hand',updated_at:new Date().toISOString()}).eq('id',fromInbox.id);if(src)delete S.inv[slug(src.invoice_no)];S.inv[id]=D;location.hash='i-'+id;refresh()};
}
/* =====================================================================
   Warranty claims · Estimate approval · Fuel & km log
   ===================================================================== */
const invById=id=>Object.values(S.inv).find(i=>i._id===id)||null;
const vehIdOf=reg=>S.veh[slug(reg)]?._id||null;
const regSet=()=>new Set(vehicles().map(v=>slug(v.reg)));
const inCo=(reg,company)=>{if(!CO)return true;if(CO.startsWith('w:'))return company?company===CO.slice(2):regSet().has(slug(reg));return regSet().has(slug(reg))};
const isAccident=i=>/ZS03|ACCIDENT|BODY REPAIR/i.test((i.job_card_type||'')+' '+JC(i.job_card_type));
const lineDbId=x=>{const n=Number(String(x.id||'').replace(/^L/,''));return isFinite(n)&&n>0?n:null};
const vOpts=(cur)=>vehicles().map(v=>`<option value="${esc(v.reg)}" ${slug(v.reg)===slug(cur)?'selected':''}>${esc(v.reg)}</option>`).join('');
const coList=()=>[...new Set(allInvs().map(coOf).filter(Boolean))].sort();
async function dbDo(p,msg){if(!canEdit()){toast('Your login can view only');return false}if(!navigator.onLine){toast('You are offline. Connect to save.');return false}
 const {error}=await p;if(error){toast('Could not save: '+error.message);return false}if(msg)toast(msg);return true}
const btnLink=(href,label,id)=>`<a class="btn" ${id?`id="${id}"`:''} href="${href}" style="display:inline-flex;align-items:center;text-decoration:none">${label}</a>`;

/* ---------- odometer readings from invoices + fuel log ---------- */
function readings(reg){const R=[];for(const i of allInvs())if(slug(i.reg)===slug(reg)&&N(i.odometer)>0)R.push({date:i.invoice_date,odo:N(i.odometer),src:'visit'});
 for(const f of S.fuel||[])if(slug(f.reg)===slug(reg)&&N(f.odometer)>0)R.push({date:f.log_date,odo:N(f.odometer),src:'fuel'});
 return R.sort((a,b)=>String(a.date).localeCompare(String(b.date))||a.odo-b.odo)}
function kmPerDay(reg){const R=readings(reg);if(R.length<2)return null;const last=R[R.length-1];const from=addDays(last.date,-365);
 let P=R.filter(r=>r.date>=from);if(P.length<2)P=R;const d=days(P[0].date,last.date);return d>0?(last.odo-P[0].odo)/d:null}

/* ---------- warranty ---------- */
const WST=['To claim','Submitted','Approved','Part approved','Rejected','Settled','Not claimable'];
const wstTag=s=>({'To claim':'w',Submitted:'w',Approved:'g','Part approved':'g',Rejected:'r',Settled:'g','Not claimable':''}[s]??'');
const claims=()=>(S.wc||[]).filter(c=>inCo(c.reg,c.company));
const openClaim=c=>['To claim','Submitted','Approved','Part approved'].includes(c.status);
function wtyLeads(){const pm=N(S.set.part_wty_months)||12,pk=N(S.set.part_wty_km)||0,cb=N(S.set.comeback_days)||30;
 const done=new Set((S.wc||[]).map(c=>c.line_id).filter(Boolean)),out=[];
 for(const v of vehicles()){const L=vehInvs(v.reg),seen={},lab={};
  const vw=v.sale_date&&(v.warranty_months||v.warranty_km)?{end:v.warranty_months?addMonths(v.sale_date,v.warranty_months):null,km:N(v.warranty_km)||null}:null;
  for(const i of L)for(const x of i.items||[]){if(x.cover&&x.cover!=='Paid')continue;const cat=catOf(x),wear=x.kind==='Lube'||/Consumables|Filters/.test(cat);
   if(x.kind!=='Labour'&&x.code&&!wear){const k=slug(x.code),p=seen[k];
    if(p){const m=N(p.line.wty_months)||pm,kk=N(p.line.wty_km)||pk;const end=addMonths(p.inv.invoice_date,m),endKm=kk&&N(p.inv.odometer)?N(p.inv.odometer)+kk:null;
     const within=i.invoice_date<=end&&(!endKm||!N(i.odometer)||N(i.odometer)<=endKm);
     if(within&&!(isAccident(i)&&(isAccident(p.inv)||/Cabin|Electrical/.test(cat)))){const gk=N(i.odometer)&&N(p.inv.odometer)?N(i.odometer)-N(p.inv.odometer):null;
      out.push({type:'Part failed again',reg:v.reg,inv:i,line:x,amount:N(x.total),why:`Same part fitted on ${fd(p.inv.invoice_date)}; replaced again ${days(p.inv.invoice_date,i.invoice_date)} days${gk!=null?' and '+km(gk):''} later, inside the ${m}-month part warranty${kk?' / '+km(kk):''}.`,prev:p})}}
    seen[k]={inv:i,line:x}}
   if(x.kind==='Labour'&&!i.pms){const k=lineKey(x),p=lab[k];if(p&&p.inv!==i&&days(p.inv.invoice_date,i.invoice_date)<=cb)out.push({type:'Repeat repair',reg:v.reg,inv:i,line:x,amount:N(x.total),why:`Same job done on ${fd(p.inv.invoice_date)}, only ${days(p.inv.invoice_date,i.invoice_date)} days earlier. Ask for the rework free of charge.`,prev:p});lab[k]={inv:i,line:x}}
   if(vw&&!i.pms&&!isAccident(i)&&!wear&&(!vw.end||i.invoice_date<=vw.end)&&(!vw.km||!N(i.odometer)||N(i.odometer)<=vw.km))
    out.push({type:'Under vehicle warranty',reg:v.reg,inv:i,line:x,amount:N(x.total),why:`Paid while the vehicle warranty was running (till ${vw.end?fd(vw.end):'—'}${vw.km?' / '+km(vw.km):''}).`})}}
 const uniq={};for(const o of out){const id=lineDbId(o.line);if(id&&done.has(id))continue;const k=o.inv.invoice_no+'|'+o.line.id;if(!uniq[k])uniq[k]=o}
 return Object.values(uniq).sort((a,b)=>String(b.inv.invoice_date).localeCompare(String(a.inv.invoice_date)))}

function viewWarranty(){const C=claims(),Ld=wtyLeads(),ed=canEdit();
 const sum=(arr,k)=>arr.reduce((s,c)=>s+N(c[k]),0);const op=C.filter(openClaim),setl=C.filter(c=>c.status==='Settled');
 const V=vehicles();
 app.innerHTML=`<h2>${Ld.length?`${esc(inr0(Ld.reduce((s,o)=>s+o.amount,0)))} worth of possible warranty items`:'Warranty'}</h2>
 <p class="mut" style="max-width:80ch">The ledger looks for parts that failed again inside their warranty, jobs that had to be redone within ${esc(N(S.set.comeback_days)||30)} days, and anything paid while the vehicle warranty was running. Start a claim for each real one, or mark it not claimable.</p>
 <div class="kpis lite"><div><b>${op.length}</b><span>Claims open</span></div><div><b>${esc(inr0(sum(C.filter(c=>c.status!=='Not claimable'),'amount_claimed')))}</b><span>Claimed</span></div><div><b>${esc(inr0(sum(C,'amount_approved')))}</b><span>Approved</span></div><div><b>${setl.length}</b><span>Settled</span></div></div>
 <h3 style="margin-top:22px">Worth checking (${Ld.length})</h3>
 ${Ld.length?`<div class="scroll"><table class="stack"><thead><tr><th>Invoice</th><th>Vehicle</th><th>Code</th><th>Part / job</th><th>Why</th><th class="n">Paid</th>${ed?'<th></th>':''}</tr></thead><tbody>${Ld.map((o,n)=>`<tr><td><a href="#i-${esc(slug(o.inv.invoice_no))}">${esc(fd(o.inv.invoice_date))}</a> <span class="mut">${esc(o.inv.invoice_no)}</span></td><td>${esc(o.reg)}</td><td>${esc(o.line.code||'—')}</td><td>${esc(o.line.desc)}<br><span class="tag w">${esc(o.type)}</span></td><td style="max-width:42ch;font-size:14px">${esc(o.why)}</td><td class="n"><b>${esc(inr(o.amount))}</b></td>${ed?`<td style="white-space:nowrap"><button class="btn p" data-lead="${n}">Start claim</button> <button class="btn" data-nc="${n}">Not claimable</button></td>`:''}</tr>`).join('')}</tbody></table></div>`:'<div class="empty">Nothing to check right now.</div>'}
 <h3 style="margin-top:28px">Claims (${C.length})</h3>
 ${ed?`<div class="toolbar"><button class="btn p" id="newclaim">New claim</button></div>`:''}
 ${C.length?`<div class="scroll"><table class="stack"><thead><tr><th>Claim date</th><th>Vehicle</th><th>Claim no</th><th>Part / job</th><th>Invoice</th><th class="n">Claimed</th><th class="n">Approved</th><th>Status</th><th class="n">Days open</th>${ed?'<th></th>':''}</tr></thead><tbody>${[...C].sort((a,b)=>String(b.claim_date).localeCompare(String(a.claim_date))).map(c=>{const inv=invById(c.invoice_id);const dOpen=openClaim(c)?days(c.claim_date,today()):(c.settled_date?days(c.claim_date,c.settled_date):null);
  return `<tr><td>${esc(fd(c.claim_date))}</td><td>${esc(c.reg)}</td><td>${esc(c.claim_no||'—')}</td><td>${esc(c.description)}${c.part_code?` <span class="mut">${esc(c.part_code)}</span>`:''}${c.failure?`<br><span class="mut" style="font-size:13px">${esc(c.failure)}</span>`:''}</td><td>${inv?`<a href="#i-${esc(slug(inv.invoice_no))}">${esc(fd(inv.invoice_date))}</a>`:'—'}</td><td class="n">${c.amount_claimed!=null?esc(inr(c.amount_claimed)):'—'}</td><td class="n">${c.amount_approved!=null?esc(inr(c.amount_approved)):'—'}</td><td><span class="tag ${wstTag(c.status)}">${esc(c.status)}</span></td><td class="n">${dOpen??'—'}</td>${ed?`<td><button class="btn" data-ec="${c.id}">Edit</button></td>`:''}</tr>`}).join('')}</tbody></table></div>`:'<div class="empty">No claims yet.</div>'}
 <div class="grid2" style="margin-top:28px"><div class="card"><h3>Vehicle warranty</h3>${V.length?`<table class="stack"><thead><tr><th>Vehicle</th><th>Terms</th><th>Ends</th><th>Status</th></tr></thead><tbody>${V.map(v=>{const w=wtyState(v);return `<tr><td><a href="#v-${esc(slug(v.reg))}">${esc(v.reg)}</a></td><td>${v.warranty_months?esc(v.warranty_months+' months'):'—'} / ${esc(km(v.warranty_km))}</td><td>${esc(w[1]?fd(w[1]):'—')}</td><td>${w[2]}</td></tr>`}).join('')}</tbody></table><p class="mut" style="font-size:13px">Set the terms from the vehicle page → Edit vehicle details.</p>`:'<div class="empty">No vehicles.</div>'}</div>
 <div class="card"><h3>Warranty rules</h3><p class="mut" style="font-size:14px">Used when a part line has no warranty of its own recorded.</p><div class="form"><label>Part warranty (months)<input id="wpm" type="number" min="0" value="${esc(S.set.part_wty_months??12)}" ${ed?'':'disabled'}></label><label>Part warranty (km, blank = no limit)<input id="wpk" type="number" min="0" value="${esc(S.set.part_wty_km??'')}" ${ed?'':'disabled'}></label><label>Repeat repair window (days)<input id="wcb" type="number" min="1" value="${esc(S.set.comeback_days??30)}" ${ed?'':'disabled'}></label></div>${ed?'<div class="toolbar" style="margin-top:12px"><button class="btn p" id="wsave">Save rules</button></div>':''}</div></div>`;
 if(!ed)return;
 $('#newclaim').onclick=()=>editClaim(null);
 app.querySelectorAll('[data-ec]').forEach(b=>b.onclick=()=>editClaim((S.wc||[]).find(c=>c.id===N(b.dataset.ec))));
 const fromLead=o=>({reg:o.reg,company:coOf(o.inv),claim_date:today(),invoice_id:o.inv._id,line_id:lineDbId(o.line),part_code:o.line.code||'',description:o.line.desc,failure:o.why,odometer:o.inv.odometer,amount_claimed:r2(o.amount),status:'To claim'});
 app.querySelectorAll('[data-lead]').forEach(b=>b.onclick=()=>editClaim(fromLead(Ld[N(b.dataset.lead)]),true));
 app.querySelectorAll('[data-nc]').forEach(b=>b.onclick=()=>{const o=Ld[N(b.dataset.nc)];ask(`Mark ${o.line.desc} on ${fd(o.inv.invoice_date)} as not claimable? It stops being listed here.`,'Not claimable',async()=>{const d=fromLead(o);d.status='Not claimable';d.amount_claimed=null;if(await saveClaim(d))refresh()})});
 $('#wsave').onclick=async()=>{const v=id=>$(id).value===''?null:N($(id).value);if(await dbDo(sb.from('settings').upsert([{key:'part_wty_months',value:v('#wpm')??12},{key:'part_wty_km',value:v('#wpk')},{key:'comeback_days',value:v('#wcb')??30}]),'Warranty rules saved'))refresh()}}

async function saveClaim(d){const vid=vehIdOf(d.reg);if(!vid){toast('Pick a vehicle');return false}if(!String(d.description||'').trim()){toast('Describe the part or job');return false}
 const row={vehicle_id:vid,company:d.company||null,claim_no:d.claim_no||null,claim_date:d.claim_date||today(),invoice_id:d.invoice_id||null,line_id:d.line_id||null,part_code:d.part_code||null,description:String(d.description).trim(),failure:d.failure||null,odometer:d.odometer==null||d.odometer===''?null:N(d.odometer),amount_claimed:d.amount_claimed==null||d.amount_claimed===''?null:r2(d.amount_claimed),amount_approved:d.amount_approved==null||d.amount_approved===''?null:r2(d.amount_approved),status:d.status||'To claim',settled_date:d.settled_date||null,notes:d.notes||null,updated_at:new Date().toISOString()};
 return dbDo(d.id?sb.from('warranty_claims').update(row).eq('id',d.id):sb.from('warranty_claims').insert(row),'Claim saved')}
function editClaim(c,isNew){const x={...(c||{reg:vehicles()[0]?.reg||'',claim_date:today(),status:'To claim',company:CO.startsWith('w:')?CO.slice(2):''})};
 const invOpts=reg=>`<option value="">— none —</option>`+vehInvs(reg).slice().reverse().map(i=>`<option value="${i._id}" ${i._id===x.invoice_id?'selected':''}>${esc(fd(i.invoice_date)+' · '+i.invoice_no)}</option>`).join('');
 const F=[['claim_no','Claim no'],['claim_date','Claim date','date'],['part_code','Part code'],['description','Part / job *'],['failure','What failed'],['odometer','Odometer at failure','number'],['amount_claimed','Amount claimed ₹','number'],['amount_approved','Amount approved ₹','number'],['settled_date','Settled on','date']];
 modal(`<h3>${x.id?'Edit claim':'New warranty claim'}</h3><div class="form" style="max-height:62vh;overflow:auto;padding:2px">
 <label>Vehicle<select id="cv">${vOpts(x.reg)}</select></label><label>Service company<input id="cco" list="dl-co2" value="${esc(x.company||'')}"><datalist id="dl-co2">${coList().map(c=>`<option value="${esc(c)}">`).join('')}</datalist></label>
 <label>Invoice it relates to<select id="ci">${invOpts(x.reg)}</select></label>
 ${F.map(([k,l,t])=>`<label>${l}<input data-c="${k}" type="${t||'text'}" ${t==='number'?'step="any"':''} value="${esc(x[k]??'')}"></label>`).join('')}
 <label>Status<select id="cs">${WST.map(s=>`<option ${x.status===s?'selected':''}>${s}</option>`).join('')}</select></label>
 <label style="grid-column:1/-1">Notes<textarea id="cn" rows="2">${esc(x.notes||'')}</textarea></label></div>
 <div class="toolbar" style="justify-content:space-between"><span>${x.id?'<button class="btn d" id="cdel">Delete</button>':''}</span><span style="display:flex;gap:8px"><button class="btn" id="mn">Cancel</button><button class="btn p" id="my">Save claim</button></span></div>`,b=>{
  b.querySelector('#cv').onchange=e=>{x.invoice_id=null;b.querySelector('#ci').innerHTML=invOpts(e.target.value)};
  b.querySelector('#mn').onclick=closeModal;
  b.querySelector('#cdel')&&(b.querySelector('#cdel').onclick=async()=>{if(await dbDo(sb.from('warranty_claims').delete().eq('id',x.id),'Claim deleted')){closeModal();refresh()}});
  b.querySelector('#my').onclick=async()=>{const d={...x,reg:b.querySelector('#cv').value,company:b.querySelector('#cco').value.trim(),invoice_id:b.querySelector('#ci').value?N(b.querySelector('#ci').value):null,status:b.querySelector('#cs').value,notes:b.querySelector('#cn').value.trim()};
   b.querySelectorAll('[data-c]').forEach(i=>d[i.dataset.c]=i.value.trim());if(d.invoice_id!==x.invoice_id)d.line_id=null;
   if(await saveClaim(d)){closeModal();refresh()}}})}

/* ---------- estimates ---------- */
const EST=['Pending','Approved','Part approved','Rejected','Billed'];
const estTag=s=>({Pending:'w',Approved:'g','Part approved':'g',Rejected:'r',Billed:''}[s]??'');
const eAmt=l=>r2(N(l.qty)*N(l.unit)*(1+N(l.rate)/100));
function eTot(e){const all=(e.lines||[]).reduce((s,l)=>s+eAmt(l),0),ok=(e.lines||[]).filter(l=>l.approved!==false).reduce((s,l)=>s+eAmt(l),0);return{all:r2(all),ok:r2(ok)}}
const ests=()=>(S.est||[]).filter(e=>inCo(e.reg,e.company)).sort((a,b)=>String(b.estimate_date).localeCompare(String(a.estimate_date))||b.id-a.id);
const estMatch=(l,x)=>l.kind==='Labour'||x.kind==='Labour'?(l.kind===x.kind&&((l.code&&slug(l.code)===slug(x.code)&&slug(l.desc)===slug(x.desc))||slug(l.desc)===slug(x.desc))):(l.code?slug(l.code)===slug(x.code):slug(l.desc)===slug(x.desc));
function estCompare(e){const inv=invById(e.invoice_id);if(!inv)return null;const ok=(e.lines||[]).filter(l=>l.approved!==false),used=new Set();
 const extra=[],dear=[],matched=[];for(const x of inv.items||[]){const k=ok.findIndex((l,n)=>!used.has(n)&&estMatch(l,x));
  if(k<0){extra.push(x);continue}used.add(k);const l=ok[k];matched.push({l,x});const ur=x.kind==='Labour'?N(x.unit):N(x.unit);if(N(l.unit)&&ur>N(l.unit)+0.005)dear.push({l,x,pct:(ur/N(l.unit)-1)*100,extra:(ur-N(l.unit))*(x.kind==='Labour'?1:N(x.qty)||1)})}
 const missing=ok.filter((l,n)=>!used.has(n));const bill=calc(inv).total,t=eTot(e);
 return{inv,bill,approved:t.ok,diff:r2(bill-t.ok),pct:t.ok?(bill/t.ok-1)*100:null,extra,extraAmt:r2(extra.reduce((s,x)=>s+N(x.total),0)),dear,missing,matched}}

function viewEstimates(){const E=ests(),ed=canEdit();const pend=E.filter(e=>e.status==='Pending');const over=E.map(estCompare).filter(c=>c&&c.diff>0.5);
 app.innerHTML=`<h2>Estimates</h2><p class="mut" style="max-width:80ch">Record the workshop's estimate before work starts, tick the lines you approve, and link the final bill. The ledger then shows anything billed that you did not approve and any rate above the estimate.</p>
 <div class="kpis lite"><div><b>${E.length}</b><span>Estimates</span></div><div><b>${pend.length}</b><span>Waiting for approval</span></div><div><b>${esc(inr0(E.filter(e=>['Approved','Part approved','Billed'].includes(e.status)).reduce((s,e)=>s+eTot(e).ok,0)))}</b><span>Approved value</span></div><div><b>${esc(inr0(over.reduce((s,c)=>s+c.diff,0)))}</b><span>Billed above approved</span></div></div>
 ${ed?`<div class="toolbar" style="margin-top:14px">${btnLink('#se-new','New estimate')}</div>`:''}
 ${E.length?`<div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Estimate no</th><th>Vehicle</th><th>Service company</th><th class="n">Estimated</th><th class="n">Approved</th><th>Status</th><th>Final bill</th><th class="n">Bill vs approved</th></tr></thead><tbody>${E.map(e=>{const t=eTot(e),c=estCompare(e);
  return `<tr class="click" data-go="s-${e.id}"><td>${esc(fd(e.estimate_date))}</td><td><a href="#s-${e.id}">${esc(e.estimate_no||'Estimate '+e.id)}</a></td><td>${esc(e.reg)}</td><td>${esc(e.company||'—')}</td><td class="n">${esc(inr(t.all))}</td><td class="n">${esc(inr(t.ok))}</td><td><span class="tag ${estTag(e.status)}">${esc(e.status)}</span></td><td>${c?`<a href="#i-${esc(slug(c.inv.invoice_no))}">${esc(fd(c.inv.invoice_date))}</a> ${esc(inr0(c.bill))}`:'—'}</td><td class="n">${c?`<span class="tag ${c.diff>0.5?'r':'g'}">${c.diff>0.5?'+':''}${esc(inr0(c.diff))}${c.pct!=null?` (${c.pct>0?'+':''}${c.pct.toFixed(1)}%)`:''}</span>`:'—'}</td></tr>`}).join('')}</tbody></table></div>`:'<div class="empty" style="margin-top:14px">No estimates yet.</div>'}`}

function viewEstimate(id){const e=(S.est||[]).find(x=>x.id===N(id));if(!e){app.innerHTML='<div class="empty" style="margin-top:24px">Estimate not found.</div>';return}
 const t=eTot(e),c=estCompare(e),ed=canEdit();
 heroBand(`<p style="margin:16px 0 8px"><a href="#estimates" style="color:#fff">← Estimates</a> · <a href="#v-${esc(slug(e.reg))}" style="color:#fff">${esc(e.reg)}</a></p>
 <h2 style="margin:0;font-size:40px">Estimate ${esc(e.estimate_no||e.id)}</h2><div class="meta"><span>${esc(fd(e.estimate_date))}</span><span>${esc(e.company||'')}</span>${e.job_card_no?`<span>Job card ${esc(e.job_card_no)}</span>`:''}${e.odometer?`<span>${esc(km(e.odometer))}</span>`:''}<span>${esc(e.status)}${e.decided_by?' by '+esc(e.decided_by):''}${e.decided_on?' on '+esc(fd(e.decided_on)):''}</span></div>
 <div class="kpis"><div><b>${esc(inr0(t.all))}</b><span>Estimated</span></div><div><b>${esc(inr0(t.ok))}</b><span>Approved</span></div><div><b>${c?esc(inr0(c.bill)):'—'}</b><span>Final bill</span></div><div><b>${c?(c.diff>0?'+':'')+esc(inr0(c.diff)):'—'}</b><span>Bill vs approved</span></div></div>
 ${ed?`<div class="toolbar" style="margin-bottom:0"><a class="btn" href="#se-${e.id}" style="display:inline-flex;align-items:center;text-decoration:none;background:#fff;color:#0b4f8a">Edit</a>${e.status==='Pending'?'<button class="btn" id="eapp" style="background:#fff;color:#0b4f8a">Approve all</button><button class="btn" id="erej" style="background:#fff;color:#0b4f8a">Reject</button>':''}<button class="btn d" id="edel">Delete</button></div>`:''}`);
 const lt=(rows,cols)=>`<div class="scroll"><table class="stack"><thead><tr>${cols}</tr></thead><tbody>${rows}</tbody></table></div>`;
 app.innerHTML=`${c?`<div class="card" style="margin-top:22px"><h3>${c.diff>0.5?`Billed ${esc(inr(c.diff))} above the approved estimate`:'Bill is within the approved estimate'}</h3><p>Final bill <a href="#i-${esc(slug(c.inv.invoice_no))}">${esc(c.inv.invoice_no)}</a> of ${esc(fd(c.inv.invoice_date))}: ${esc(inr(c.bill))} against ${esc(inr(c.approved))} approved.</p>
  <div class="dl"><div><span>Billed but not approved</span>${c.extra.length} line${c.extra.length===1?'':'s'} · ${esc(inr(c.extraAmt))}</div><div><span>Charged above estimate rate</span>${c.dear.length} line${c.dear.length===1?'':'s'} · ${esc(inr(c.dear.reduce((s,d)=>s+d.extra,0)))}</div><div><span>Approved but not billed</span>${c.missing.length} line${c.missing.length===1?'':'s'}</div></div></div>`:`<p class="mut" style="margin-top:22px">${ed?'Link the final bill in Edit once the work is invoiced, to compare it with this estimate.':'No final bill linked yet.'}</p>`}
 <h2>Estimate lines (${(e.lines||[]).length})</h2>${(e.lines||[]).length?lt(e.lines.map((l,n)=>`<tr><td>${n+1}</td><td>${esc(l.kind)}</td><td>${esc(l.code||'—')}</td><td>${esc(l.desc)}</td><td class="n">${esc(l.qty)}</td><td class="n">${esc(inr(l.unit))}</td><td class="n">${esc(l.rate)}</td><td class="n"><b>${esc(inr(eAmt(l)))}</b></td><td>${l.approved!==false?'<span class="tag g">approved</span>':'<span class="tag">not approved</span>'}</td></tr>`).join(''),'<th>#</th><th>Kind</th><th>Code</th><th>Description</th><th class="n">Qty</th><th class="n">Rate</th><th class="n">GST %</th><th class="n">Amount</th><th>Decision</th>'):'<div class="empty">No lines.</div>'}
 ${c&&c.extra.length?`<h2>Billed but not approved (${c.extra.length})</h2>${lt(c.extra.map(x=>`<tr><td>${esc(x.kind)}</td><td>${esc(x.code||'—')}</td><td>${esc(x.desc)}</td><td class="n">${esc(x.qty)}</td><td class="n">${esc(inr(x.unit))}</td><td class="n"><b>${esc(inr(x.total))}</b></td></tr>`).join(''),'<th>Kind</th><th>Code</th><th>Description</th><th class="n">Qty</th><th class="n">Rate</th><th class="n">Total</th>')}`:''}
 ${c&&c.dear.length?`<h2>Charged above estimate rate (${c.dear.length})</h2>${lt(c.dear.map(d=>`<tr><td>${esc(d.x.code||'—')}</td><td>${esc(d.x.desc)}</td><td class="n">${esc(inr(d.l.unit))}</td><td class="n">${esc(inr(d.x.unit))}</td><td class="n" style="color:var(--red)">+${d.pct.toFixed(1)}%</td><td class="n"><b>${esc(inr(d.extra))}</b></td></tr>`).join(''),'<th>Code</th><th>Description</th><th class="n">Estimate rate</th><th class="n">Billed rate</th><th class="n">Up by</th><th class="n">Extra</th>')}`:''}
 ${c&&c.missing.length?`<h2>Approved but not billed (${c.missing.length})</h2>${lt(c.missing.map(l=>`<tr><td>${esc(l.code||'—')}</td><td>${esc(l.desc)}</td><td class="n">${esc(inr(eAmt(l)))}</td></tr>`).join(''),'<th>Code</th><th>Description</th><th class="n">Estimated</th></tr>')}<p class="mut" style="font-size:14px">These may still be pending, or billed under a different code.</p>`:''}
 ${e.notes?`<p class="card" style="margin-top:18px">${esc(e.notes)}</p>`:''}`;
 if(!ed)return;
 const setStatus=async(st)=>{const p={...e,status:st,decided_on:e.decided_on||today(),decided_by:e.decided_by||S.user?.email||'',lines:(e.lines||[]).map(l=>({...l,approved:st==='Approved'?true:st==='Rejected'?false:l.approved}))};if(await rpc('save_estimate',p,st==='Approved'?'Estimate approved':'Estimate rejected')!=null)refresh()};
 $('#eapp')&&($('#eapp').onclick=()=>setStatus('Approved'));$('#erej')&&($('#erej').onclick=()=>ask('Reject the whole estimate?','Reject',()=>setStatus('Rejected')));
 $('#edel').onclick=()=>ask(`Delete estimate ${e.estimate_no||e.id}?`,'Delete',async()=>{if(await dbDo(sb.from('estimates').delete().eq('id',e.id),'Estimate deleted')){location.hash='estimates';refresh()}})}

const refRate=code=>{const pm=(S.pm||{})[code];if(pm&&pm.agreed_rate!=null)return N(pm.agreed_rate);let last=null;for(const i of allInvs())for(const x of i.items||[])if(x.code&&slug(x.code)===slug(code))last=N(x.unit);return last};
function editEstimate(id){const src=id?(S.est||[]).find(x=>x.id===N(id)):null;if(id&&!src){app.innerHTML='<div class="empty">Estimate not found.</div>';return}
 const reg0=src?src.reg:(newFor||vehicles()[0]?.reg||'');newFor=null;
 const D=src?JSON.parse(JSON.stringify(src)):{estimate_no:'',reg:reg0,company:CO.startsWith('w:')?CO.slice(2):(coList()[0]||''),estimate_date:today(),job_card_no:'',odometer:null,status:'Pending',decided_by:'',decided_on:'',invoice_id:null,notes:'',lines:[]};
 editing=D;
 const invOpts=()=>`<option value="">— not billed yet —</option>`+vehInvs(D.reg).slice().reverse().map(i=>`<option value="${i._id}" ${i._id===D.invoice_id?'selected':''}>${esc(fd(i.invoice_date)+' · '+i.invoice_no+' · '+inr0(calc(i).total))}</option>`).join('');
 const H=[['estimate_no','Estimate no'],['estimate_date','Estimate date','date'],['job_card_no','Job card no'],['odometer','Odometer','number'],['decided_by','Approved / rejected by'],['decided_on','Decided on','date']];
 app.innerHTML=`<h2>${src?'Edit estimate '+esc(src.estimate_no||src.id):'New estimate'}</h2>
 <div class="form"><label>Vehicle<select id="sv">${vOpts(D.reg)}</select></label><label>Service company<input id="sco" list="dl-co3" value="${esc(D.company||'')}"><datalist id="dl-co3">${coList().map(c=>`<option value="${esc(c)}">`).join('')}</datalist></label>
 ${H.map(([k,l,t])=>`<label>${l}<input data-s="${k}" type="${t||'text'}" value="${esc(D[k]??'')}"></label>`).join('')}
 <label>Status<select id="sst">${EST.map(s=>`<option ${D.status===s?'selected':''}>${s}</option>`).join('')}</select></label><label>Final bill<select id="sinv">${invOpts()}</select></label></div>
 <h2>Lines</h2><p class="mut" style="font-size:14px;margin-top:-6px">Rates are before GST. Typing a known part code fills its agreed rate, or the rate last paid. Untick a line you do not approve.</p>
 <div class="scroll"><table class="ed"><thead><tr><th>Kind</th><th>Code</th><th>Description</th><th>Qty</th><th>Rate</th><th>GST %</th><th>Amount</th><th>Approve</th><th></th></tr></thead><tbody id="slines"></tbody></table></div>
 <div class="toolbar"><button class="btn" data-sadd="Spare">Add part</button><button class="btn" data-sadd="Lube">Add lube / oil</button><button class="btn" data-sadd="Labour">Add labour</button><button class="btn" id="sfind">Add open advisor findings</button></div>
 <p id="stot" style="font-weight:600"></p>
 <label style="display:grid;gap:3px;font-size:13px;color:var(--mut)">Notes<textarea id="snotes" rows="3">${esc(D.notes||'')}</textarea></label>
 <div class="toolbar" style="justify-content:flex-end;position:sticky;bottom:0;background:var(--bg);padding:10px 0;border-top:1px solid var(--line)"><a class="btn" href="${src?'#s-'+src.id:'#estimates'}" id="scancel" style="display:inline-flex;align-items:center;text-decoration:none">Cancel</a><button class="btn p" id="ssave">Save estimate</button></div>`;
 const tot=()=>{const t=eTot(D);$('#stot').textContent=`${D.lines.length} lines · estimated ${inr(t.all)} · approved ${inr(t.ok)} (with GST)`};
 const draw=()=>{$('#slines').innerHTML=D.lines.map((l,n)=>`<tr data-n="${n}"><td><select data-l="kind">${['Spare','Lube','Labour'].map(k=>`<option ${l.kind===k?'selected':''}>${k}</option>`).join('')}</select></td><td><input data-l="code" value="${esc(l.code||'')}" style="width:130px"></td><td><input data-l="desc" value="${esc(l.desc||'')}" style="min-width:240px"></td><td><input data-l="qty" type="number" step="any" value="${esc(l.qty)}" style="width:70px"></td><td><input data-l="unit" type="number" step="any" value="${esc(l.unit)}" style="width:110px"></td><td><input data-l="rate" type="number" step="any" value="${esc(l.rate)}" style="width:70px"></td><td class="n" data-amt>${esc(inr(eAmt(l)))}</td><td style="text-align:center"><input data-l="approved" type="checkbox" ${l.approved!==false?'checked':''} style="width:22px;height:22px"></td><td><button class="btn d" data-sx="${n}" aria-label="Remove line" style="padding:0 10px">✕</button></td></tr>`).join('')||'<tr><td colspan="9" class="mut">No lines yet.</td></tr>';tot()};
 $('#slines').addEventListener('input',e=>{const tr=e.target.closest('tr[data-n]');if(!tr)return;const l=D.lines[tr.dataset.n],f=e.target.dataset.l;if(!f||f==='approved')return;l[f]=['qty','unit','rate'].includes(f)?(e.target.value===''?0:N(e.target.value)):e.target.value;tr.querySelector('[data-amt]').textContent=inr(eAmt(l));tot()});
 $('#slines').addEventListener('change',e=>{const tr=e.target.closest('tr[data-n]');if(!tr)return;const l=D.lines[tr.dataset.n],f=e.target.dataset.l;
  if(f==='approved'){l.approved=e.target.checked;tot()}
  if(f==='kind'){l.kind=e.target.value;if(l.kind==='Labour'&&N(l.rate)===28)l.rate=18}
  if(f==='code'&&l.code&&!N(l.unit)){const r=refRate(l.code),pm=(S.pm||{})[l.code];if(r!=null){l.unit=r;if(pm){if(!l.desc)l.desc=pm.description||'';if(pm.gst_rate!=null)l.rate=N(pm.gst_rate)}draw()}}});
 $('#slines').addEventListener('click',e=>{const b=e.target.closest('[data-sx]');if(b){D.lines.splice(N(b.dataset.sx),1);draw()}});
 document.querySelectorAll('[data-sadd]').forEach(b=>b.onclick=()=>{const k=b.dataset.sadd;D.lines.push({kind:k,code:'',desc:'',qty:1,unit:0,rate:18,approved:true});draw();$('#slines').lastElementChild.querySelector('[data-l="code"]').focus()});
 $('#sfind').onclick=()=>{const F=[];for(const i of vehInvs(D.reg))for(const f of i.findings||[])if(['Open','Approved','Deferred'].includes(f.status))F.push(f);
  if(!F.length){toast('No open advisor findings for '+D.reg);return}for(const f of F)D.lines.push({kind:'Spare',code:'',desc:f.text,qty:1,unit:N(f.est),rate:0,approved:true});draw();toast(F.length+' finding'+(F.length>1?'s':'')+' added; set the GST % if the advisor amount was before GST')};
 $('#sv').onchange=e=>{D.reg=e.target.value;D.invoice_id=null;$('#sinv').innerHTML=invOpts()};
 $('#sco').oninput=e=>D.company=e.target.value;$('#sst').onchange=e=>{D.status=e.target.value;if(['Approved','Rejected','Part approved'].includes(D.status)&&!D.decided_on){D.decided_on=today();$('[data-s="decided_on"]').value=D.decided_on}};
 $('#sinv').onchange=e=>{D.invoice_id=e.target.value?N(e.target.value):null;if(D.invoice_id&&D.status!=='Rejected'){D.status='Billed';$('#sst').value='Billed'}};
 document.querySelectorAll('[data-s]').forEach(el=>el.addEventListener('input',()=>{const k=el.dataset.s;D[k]=el.type==='number'?(el.value===''?null:N(el.value)):el.value}));
 $('#snotes').oninput=e=>D.notes=e.target.value;$('#scancel').onclick=()=>{editing=null};
 draw();
 $('#ssave').onclick=async()=>{if(!D.reg){toast('Pick a vehicle');return}if(!D.lines.length){toast('Add at least one line');return}
  D.lines=D.lines.filter(l=>String(l.desc||l.code||'').trim());const btn=$('#ssave');btn.disabled=true;btn.textContent='Saving…';
  const r=await rpc('save_estimate',{...D,id:src?src.id:null},'Estimate saved');btn.disabled=false;btn.textContent='Save estimate';if(r==null)return;
  editing=null;location.hash='s-'+r;refresh()}}

/* ---------- fuel & km ---------- */
const fuels=reg=>(S.fuel||[]).filter(f=>slug(f.reg)===slug(reg)).sort((a,b)=>String(a.log_date).localeCompare(String(b.log_date))||N(a.odometer)-N(b.odometer));
function fuelStats(reg){const L=fuels(reg),rows=L.map(f=>({...f}));let prevFull=null,acc=0,accAmt=0,segKm=0,segL=0,segAmt=0;
 rows.forEach((f,n)=>{f.since=n?N(f.odometer)-N(rows[n-1].odometer):null;f.ppl=N(f.litres)?N(f.amount)/N(f.litres):null;acc+=N(f.litres);accAmt+=N(f.amount);
  if(f.full_tank){if(prevFull){const k=N(f.odometer)-N(prevFull.odometer);if(k>0&&acc>0){f.kmpl=k/acc;segKm+=k;segL+=acc;segAmt+=accAmt}}prevFull=f;acc=0;accAmt=0}});
 const kmplL=rows.filter(f=>f.kmpl);const avg=segL?segKm/segL:null,lastK=kmplL[kmplL.length-1]?.kmpl??null;
 return{rows,avg,last:lastK,drop:avg&&lastK&&kmplL.length>=3&&lastK<avg*0.85,cpk:segKm?segAmt/segKm:null,litres:rows.reduce((s,f)=>s+N(f.litres),0),spend:rows.reduce((s,f)=>s+N(f.amount),0)}}
function nextService(reg){const t=vstats(reg),p=t.pms,kd=kmPerDay(reg);if(!p.last)return{msg:'Mark a visit as periodic service to predict the next one.',t};if(!p.km&&!p.days)return{msg:'Set a periodic service interval in Setup to predict the next one.',t};
 const byKm=p.dueKm&&kd&&t.estOdo!=null?addDays(today(),Math.round((p.dueKm-t.estOdo)/kd)):null;const cands=[byKm,p.dueDate].filter(Boolean).sort();
 return{t,kd,byKm,byDate:p.dueDate,due:cands[0]||null,dueKm:p.dueKm,left:p.dueKm&&t.estOdo!=null?p.dueKm-t.estOdo:null}}
let FV='';
function viewFuel(){const V=vehicles(),ed=canEdit();if(!V.length){app.innerHTML='<h2>Fuel & km</h2><div class="empty">No vehicles.</div>';return}
 if(!V.some(v=>slug(v.reg)===slug(FV)))FV=V[0].reg;const st=fuelStats(FV),ns=nextService(FV),R=readings(FV),last=R[R.length-1];
 app.innerHTML=`<h2>Fuel & km</h2><div class="toolbar"><label style="flex:0 1 240px">Vehicle<select id="fv">${vOpts(FV)}</select></label></div>
 <div class="kpis lite"><div><b>${st.avg?st.avg.toFixed(2)+' km/l':'—'}</b><span>Average mileage</span></div><div><b>${st.last?st.last.toFixed(2)+' km/l':'—'}</b><span>Latest full-to-full</span></div><div><b>${st.cpk?'₹'+st.cpk.toFixed(2):'—'}</b><span>Fuel cost per km</span></div><div><b>${ns.kd?Math.round(ns.kd)+' km':'—'}</b><span>Running per day</span></div><div><b>${esc(km(ns.t.estOdo))}</b><span>Estimated odometer today</span></div></div>
 ${st.drop?`<p><span class="tag r" style="font-size:15px;padding:6px 12px">Mileage dropped: ${st.last.toFixed(2)} km/l against ${st.avg.toFixed(2)} average. Check tyres, injectors, air filter and driving.</span></p>`:''}
 <div class="grid2" style="margin-top:18px"><div class="card"><h3>Next periodic service</h3>${ns.msg?`<p class="mut">${esc(ns.msg)}</p>`:`<p style="font-size:22px;margin:6px 0"><b>${ns.due?esc(fd(ns.due)):'—'}</b> ${ns.due&&ns.due<today()?'<span class="tag r">overdue</span>':ns.due&&days(today(),ns.due)<=30?'<span class="tag w">due soon</span>':''}</p><div class="dl"><div><span>Due at</span>${esc(km(ns.dueKm))}${ns.left!=null?` (${ns.left<0?esc(km(-ns.left))+' overdue':esc(km(ns.left))+' to go'})`:''}</div><div><span>By km, at current running</span>${ns.byKm?esc(fd(ns.byKm)):'—'}</div><div><span>By time interval</span>${ns.byDate?esc(fd(ns.byDate)):'—'}</div><div><span>Last periodic service</span>${esc(fd(ns.t.pms.last.invoice_date))} at ${esc(km(ns.t.pms.last.odometer))}</div></div><p class="mut" style="font-size:13px">Whichever comes first. Running per day uses the last year of odometer readings from fuel fills and workshop visits.</p>`}</div>
 <div class="card"><h3>${ed?'Add a fuel fill or km reading':'Readings'}</h3>${ed?`<div class="form"><label>Date<input id="fd" type="date" value="${today()}"></label><label>Odometer (km) *<input id="fo" type="number" min="0" placeholder="${last?'last '+Math.round(last.odo):''}"></label><label>Litres<input id="fl" type="number" step="any" min="0" placeholder="blank = km reading only"></label><label>Amount ₹<input id="fa" type="number" step="any" min="0"></label><label>Station<input id="fs" list="dl-st"><datalist id="dl-st">${[...new Set((S.fuel||[]).map(f=>f.station).filter(Boolean))].map(s=>`<option value="${esc(s)}">`).join('')}</datalist></label><label>Driver<input id="fdr" value="${esc(S.veh[slug(FV)]?.driver||'')}"></label></div>
 <label style="display:flex;gap:10px;align-items:center;margin-top:12px"><input type="checkbox" id="ff" checked style="width:22px;height:22px"> Tank filled full (needed for mileage)</label><div class="toolbar" style="margin-top:12px"><button class="btn p" id="fadd">Save</button></div>`:`<p class="mut">${st.rows.length} entries · ${esc(inr0(st.spend))} on ${st.litres.toFixed(0)} litres</p>`}</div></div>
 <h2>Log (${st.rows.length}) · ${esc(inr0(st.spend))} on ${st.litres.toFixed(0)} litres</h2>
 ${st.rows.length?`<div class="scroll"><table class="stack"><thead><tr><th>Date</th><th class="n">Odometer</th><th class="n">Km since last</th><th class="n">Litres</th><th class="n">Amount</th><th class="n">₹ / litre</th><th class="n">Km / litre</th><th>Full</th><th>Station</th><th>Driver</th>${ed?'<th></th>':''}</tr></thead><tbody>${[...st.rows].reverse().map(f=>`<tr><td>${esc(fd(f.log_date))}</td><td class="n">${esc(km(f.odometer))}</td><td class="n">${f.since!=null?esc(km(f.since)):'—'}</td><td class="n">${f.litres!=null?esc(N(f.litres).toFixed(2)):'—'}</td><td class="n">${f.amount!=null?esc(inr(f.amount)):'—'}</td><td class="n">${f.ppl?esc(f.ppl.toFixed(2)):'—'}</td><td class="n">${f.kmpl?`<b style="color:${st.avg&&f.kmpl<st.avg*0.85?'var(--red)':'inherit'}">${f.kmpl.toFixed(2)}</b>`:'—'}</td><td>${f.full_tank?'Yes':'Partial'}</td><td>${esc(f.station||'')}</td><td>${esc(f.driver||'')}</td>${ed?`<td><button class="btn d" data-fdel="${f.id}" aria-label="Delete entry" style="padding:0 10px">✕</button></td>`:''}</tr>`).join('')}</tbody></table></div>`:'<div class="empty">No fuel fills or km readings yet. Add the first one above; mileage appears after two full-tank fills.</div>'}`;
 $('#fv').onchange=e=>{FV=e.target.value;viewFuel()};
 if(!ed)return;
 $('#fadd').onclick=async()=>{const o=$('#fo').value;if(o===''){toast('Enter the odometer reading');return}const d=$('#fd').value||today();
  const before=R.filter(r=>r.date<=d).pop();if(before&&N(o)<before.odo){toast(`Odometer ${Math.round(N(o))} is below the ${Math.round(before.odo)} km already recorded on ${fd(before.date)}`);return}
  const num=id=>$(id).value===''?null:N($(id).value);const litres=num('#fl');
  const row={vehicle_id:vehIdOf(FV),log_date:d,odometer:Math.round(N(o)),litres,amount:num('#fa'),full_tank:litres?$('#ff').checked:false,station:$('#fs').value.trim()||null,driver:$('#fdr').value.trim()||null};
  if(await dbDo(sb.from('fuel_logs').insert(row),litres?'Fuel fill saved':'Km reading saved'))refresh()};
 app.querySelectorAll('[data-fdel]').forEach(b=>b.onclick=()=>ask('Delete this entry?','Delete',async()=>{if(await dbDo(sb.from('fuel_logs').delete().eq('id',N(b.dataset.fdel)),'Entry deleted'))refresh()}))}

/* ---------- extra blocks on vehicle, invoice and fleet pages ---------- */
function vehicleExtras(key){const v=S.veh[key]||vehicles().find(x=>slug(x.reg)===key);if(!v)return;const reg=v.reg;
 const st=fuelStats(reg),ns=nextService(reg),E=ests().filter(e=>slug(e.reg)===key),C=claims().filter(c=>slug(c.reg)===key),Ld=wtyLeads().filter(o=>slug(o.reg)===key);
 const box=document.createElement('div');box.className='grid3';box.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px;margin-top:18px';
 box.innerHTML=`<div class="card"><h3>Fuel & next service</h3><div class="dl"><div><span>Average mileage</span>${st.avg?st.avg.toFixed(2)+' km/l':'—'}</div><div><span>Next periodic service</span>${ns.due?esc(fd(ns.due))+(ns.due<today()?' <em class="tag r" style="font-style:normal;display:inline-block">overdue</em>':''):'—'}</div></div>${st.drop?'<p><span class="tag r">Mileage dropped</span></p>':''}<p><a href="#fuel" data-fv="${esc(reg)}">Open fuel & km log →</a></p></div>
 <div class="card"><h3>Estimates</h3><div class="dl"><div><span>Recorded</span>${E.length}</div><div><span>Waiting for approval</span>${E.filter(e=>e.status==='Pending').length}</div></div>${E[0]?`<p>Latest: <a href="#s-${E[0].id}">${esc(fd(E[0].estimate_date))} · ${esc(inr0(eTot(E[0]).all))}</a> <span class="tag ${estTag(E[0].status)}">${esc(E[0].status)}</span></p>`:''}${canEdit()?`<p><a href="#se-new" data-newest="${esc(reg)}">Add an estimate for this vehicle →</a></p>`:''}</div>
 <div class="card"><h3>Warranty claims</h3><div class="dl"><div><span>Claims open</span>${C.filter(openClaim).length}</div><div><span>Worth checking</span>${Ld.length}${Ld.length?' · '+esc(inr0(Ld.reduce((s,o)=>s+o.amount,0))):''}</div></div><p><a href="#warranty">Open warranty →</a></p></div>`;
 const h=[...app.querySelectorAll('h2')].find(x=>/Where the money went/.test(x.textContent));h?h.before(box):app.append(box);
 box.querySelector('[data-fv]').onclick=()=>{FV=reg};const ne=box.querySelector('[data-newest]');if(ne)ne.onclick=()=>{newFor=reg}}
function invoiceExtras(no){const i=S.inv[no];if(!i)return;const E=(S.est||[]).filter(e=>e.invoice_id===i._id);const C=(S.wc||[]).filter(c=>c.invoice_id===i._id);if(!E.length&&!C.length)return;
 const p=document.createElement('p');p.style.cssText='margin-top:14px;display:flex;gap:8px;flex-wrap:wrap';
 p.innerHTML=E.map(e=>{const c=estCompare(e);return `<a href="#s-${e.id}" class="tag ${c&&c.diff>0.5?'r':'g'}" style="font-size:14px;padding:6px 12px;text-decoration:none">${c&&c.diff>0.5?`${esc(inr0(c.diff))} above approved estimate ${esc(e.estimate_no||'')}`:`Within approved estimate ${esc(e.estimate_no||'')}`}</a>`}).join('')+C.map(c=>`<a href="#warranty" class="tag ${wstTag(c.status)}" style="font-size:14px;padding:6px 12px;text-decoration:none">Warranty claim: ${esc(c.description)} · ${esc(c.status)}</a>`).join('');
 app.prepend(p)}
function fleetExtras(){const hero=document.querySelector('.hero .wrap');if(!hero)return;const Ld=wtyLeads(),pend=ests().filter(e=>e.status==='Pending'),op=claims().filter(openClaim),drops=vehicles().filter(v=>fuelStats(v.reg).drop);
 const bits=[];if(Ld.length)bits.push(`<a href="#warranty" class="tag w" style="font-size:15px;padding:6px 12px;text-decoration:none">${Ld.length} possible warranty item${Ld.length>1?'s':''} · ${esc(inr0(Ld.reduce((s,o)=>s+o.amount,0)))}</a>`);
 if(op.length)bits.push(`<a href="#warranty" class="tag w" style="font-size:15px;padding:6px 12px;text-decoration:none">${op.length} warranty claim${op.length>1?'s':''} open</a>`);
 if(pend.length)bits.push(`<a href="#estimates" class="tag w" style="font-size:15px;padding:6px 12px;text-decoration:none">${pend.length} estimate${pend.length>1?'s':''} waiting for approval</a>`);
 if(drops.length)bits.push(`<a href="#fuel" class="tag r" style="font-size:15px;padding:6px 12px;text-decoration:none">Mileage dropped: ${drops.map(v=>esc(v.reg)).join(', ')}</a>`);
 if(!bits.length)return;const d=document.createElement('p');d.style.cssText='display:flex;gap:8px;flex-wrap:wrap';d.innerHTML=bits.join('');const tb=hero.querySelector('.toolbar');tb?tb.before(d):hero.append(d)}

/* ---------- inbox (automatic folder sync) ---------- */
function pendingInbox(){return (S.inbox||[]).filter(r=>r.status==='needs entry'||r.status==='new')}
let newFrom=null;
function viewInbox(){const L=[...(S.inbox||[])].sort((a,b)=>String(b.updated_at||b.created_at).localeCompare(String(a.updated_at||a.created_at)));
 const byId={};for(const i of Object.values(S.inv))byId[i._id]=i;
 const tag=s=>({saved:'g','needs entry':'r',new:'w',duplicate:'',dismissed:''}[s]??'');
 app.innerHTML=`<h2>Inbox</h2><p class="mut" style="max-width:75ch">Every PDF that lands in the Drive invoice folder is listed here. The robot reads new ones every few minutes and saves them; anything it could not read waits here as <b>needs entry</b>.</p>
 ${L.length?`<div class="scroll"><table class="stack"><thead><tr><th>Received</th><th>File</th><th>Company</th><th>Status</th><th>Note</th><th></th></tr></thead><tbody>${L.map(r=>{const inv=byId[r.invoice_id];return `<tr><td>${esc(fd(String(r.created_at||'').slice(0,10)))}</td><td>${esc(r.file_name)}</td><td>${esc(r.company||'—')}</td><td><span class="tag ${tag(r.status)}">${esc(r.status)}</span></td><td>${esc(r.message||'')}</td><td style="white-space:nowrap"><a class="btn" style="display:inline-flex;align-items:center;text-decoration:none;min-height:36px" target="_blank" rel="noopener" href="https://drive.google.com/file/d/${encodeURIComponent(r.drive_file_id)}/view">PDF</a> ${inv?`<a class="btn" style="display:inline-flex;align-items:center;text-decoration:none;min-height:36px" href="#i-${esc(slug(inv.invoice_no))}">Invoice</a>`:''} ${canEdit()&&r.status==='needs entry'?`<button class="btn p" style="min-height:36px" data-enter="${r.id}">Enter invoice</button> <button class="btn" style="min-height:36px" data-retry="${r.id}">Retry</button> <button class="btn" style="min-height:36px" data-dismiss="${r.id}">Dismiss</button>`:''}</td></tr>`}).join('')}</tbody></table></div>`:'<div class="empty">Nothing yet. New PDFs saved in the Drive invoice folder appear here within a few minutes.</div>'}`;
 const upd=async(id,patch,msg)=>{const {error}=await sb.from('inbox').update({...patch,updated_at:new Date().toISOString()}).eq('id',id);toast(error?'Could not update: '+error.message:msg);refresh()};
 app.querySelectorAll('[data-retry]').forEach(b=>b.onclick=()=>upd(N(b.dataset.retry),{status:'new',attempts:0,message:'Queued for another try'},'Queued: the robot tries again within 5 minutes'));
 app.querySelectorAll('[data-dismiss]').forEach(b=>b.onclick=()=>ask('Dismiss this file? It stays in Drive but is no longer listed as needing entry.','Dismiss',()=>upd(N(b.dataset.dismiss),{status:'dismissed'},'Dismissed')));
 app.querySelectorAll('[data-enter]').forEach(b=>b.onclick=()=>{const r=L.find(x=>x.id===N(b.dataset.enter));newFrom=r;location.hash='new'});}

/* ---------- users (admin) ---------- */
async function viewUsers(){if(S.role!=='admin'){app.innerHTML='<div class="empty" style="margin-top:24px">Only an admin can manage users.</div>';return}
 app.innerHTML='<h2>Users</h2><p class="mut">Loading…</p>';
 const {data,error}=await sb.from('profiles').select('id,email,full_name,role,created_at').order('created_at');
 if(error){app.innerHTML=`<h2>Users</h2><div class="empty">${esc(error.message)}</div>`;return}
 app.innerHTML=`<h2>Users</h2><p class="mut" style="max-width:70ch">Add a login in Supabase (Authentication → Users → Add user). It appears here as a viewer; choose its role below. Editor: add and change invoices and vehicles. Viewer: look only. Admin logins are not listed here and cannot be given from the app.</p>
 <div class="scroll"><table class="stack"><thead><tr><th>Email</th><th>Name</th><th>Added</th><th>Role</th></tr></thead><tbody>${data.filter(u=>u.role!=='admin').map(u=>`<tr><td>${esc(u.email)}</td><td>${esc(u.full_name||'—')}</td><td>${esc(fd(String(u.created_at).slice(0,10)))}</td><td>${`<select data-u="${esc(u.id)}" style="width:auto">${['editor','viewer'].map(r=>`<option ${u.role===r?'selected':''}>${r}</option>`).join('')}</select>`}</td></tr>`).join('')}</tbody></table></div>${data.some(u=>u.role!=='admin')?'':'<div class="empty">No editor or viewer logins yet.</div>'}`;
 app.querySelectorAll('[data-u]').forEach(s=>s.onchange=async()=>{const {error}=await sb.from('profiles').update({role:s.value}).eq('id',s.dataset.u);toast(error?'Could not change: '+error.message:'Role changed')})}

/* ---------- data (Supabase) ---------- */
const sb=window.supabase.createClient(window.LEDGER_CONFIG.url,window.LEDGER_CONFIG.key,{auth:{persistSession:true,autoRefreshToken:true}});
S.role='viewer';S.user=null;
function canEdit(){return S.role==='admin'||S.role==='editor'}
async function q(p){const {data,error}=await p;if(error)throw error;return data}
async function fetchAll(t){let out=[],from=0;for(;;){const d=await q(sb.from(t).select('*').range(from,from+999));out=out.concat(d);if(d.length<1000)return out;from+=1000}}
async function loadAll(){
 const [cos,veh,jct,sets,invRows,lines,comps,finds,inbox,pmRows,wcRows,estRows,elRows,fuelRows]=await Promise.all([fetchAll('companies'),fetchAll('vehicles'),fetchAll('job_card_types'),fetchAll('settings'),fetchAll('invoices'),fetchAll('invoice_lines'),fetchAll('complaints'),fetchAll('advisor_findings'),fetchAll('inbox').catch(()=>[]),fetchAll('parts_master').catch(()=>[]),fetchAll('warranty_claims').catch(()=>[]),fetchAll('estimates').catch(()=>[]),fetchAll('estimate_lines').catch(()=>[]),fetchAll('fuel_logs').catch(()=>[])]);
 S.inbox=inbox;S.pm=Object.fromEntries(pmRows.map(r=>[r.code,r]));
 const C=Object.fromEntries(cos.map(c=>[c.id,c])),V=Object.fromEntries(veh.map(v=>[v.id,v]));
 const veh2={};for(const v of veh){const o=C[v.owner_company_id]||{};veh2[slug(v.reg)]={_id:v.id,reg:v.reg,make:v.make||'',model:v.model||'',chassis:v.chassis||'',engine:v.engine||'',sale_date:v.sale_date||'',owner:o.name||'',owner_gstin:o.gstin||'',driver:v.driver||'',warranty_months:v.warranty_months,warranty_km:v.warranty_km,pms_km:v.pms_km,pms_days:v.pms_days,notes:v.notes||''}}
 const by=g=>{const m={};for(const r of g)(m[r.invoice_id]=m[r.invoice_id]||[]).push(r);return m};const L=by(lines),Cm=by(comps),Fd=by(finds);
 const inv2={};for(const r of invRows){const w=C[r.workshop_id]||{},c=C[r.customer_id]||{},v=V[r.vehicle_id]||{};
  inv2[slug(r.invoice_no)]={_id:r.id,invoice_no:r.invoice_no,doc_type:r.doc_type,invoice_date:r.invoice_date,job_card_no:r.job_card_no||'',job_card_date:r.job_card_date||'',job_card_type:r.job_card_type||'',internal_ref:r.internal_ref||'',odometer:r.odometer,reg:v.reg||'',workshop:w.name||'',workshop_gstin:w.gstin||'',customer:c.name||'',customer_gstin:c.gstin||'',company:r.company_label||'',place_of_supply:r.place_of_supply||'',payment_type:r.payment_type||'',advisor:r.advisor||'',invoice_amount:r.invoice_amount==null?null:N(r.invoice_amount),pms:!!r.is_pms,notes:r.notes||'',source_file:r.source_file||'',drive_file_id:r.drive_file_id||'',
   items:(L[r.id]||[]).sort((a,b)=>a.line_no-b.line_no).map(x=>({id:'L'+x.id,kind:x.kind,code:x.code||'',desc:x.description||'',cat:x.category||'',hsn:x.hsn||'',rate:N(x.gst_rate),qty:N(x.qty),uom:x.uom||'',unit:N(x.unit_rate),disc:N(x.discount),taxable:N(x.taxable),cgst:N(x.cgst),sgst:N(x.sgst),igst:N(x.igst),cess:N(x.cess),total:N(x.total),cover:x.cover||'Paid',wty_months:x.warranty_months,wty_km:x.warranty_km})),
   complaints:(Cm[r.id]||[]).sort((a,b)=>a.id-b.id).map(x=>({text:x.text,status:x.status})),findings:(Fd[r.id]||[]).sort((a,b)=>a.id-b.id).map(x=>({text:x.text,status:x.status,est:x.estimate==null?null:N(x.estimate)}))}}
 const st=Object.fromEntries(sets.map(s=>[s.key,s.value]));const rg=id=>V[id]?.reg||'';
 S.wc=wcRows.map(c=>({...c,reg:rg(c.vehicle_id),amount_claimed:c.amount_claimed==null?null:N(c.amount_claimed),amount_approved:c.amount_approved==null?null:N(c.amount_approved)}));
 const EL={};for(const l of elRows)(EL[l.estimate_id]=EL[l.estimate_id]||[]).push(l);
 S.est=estRows.map(e=>({...e,reg:rg(e.vehicle_id),lines:(EL[e.id]||[]).sort((a,b)=>a.line_no-b.line_no).map(l=>({kind:l.kind,code:l.code||'',desc:l.description||'',qty:N(l.qty),unit:N(l.unit_rate),rate:N(l.gst_rate),approved:l.approved!==false}))}));
 S.fuel=fuelRows.map(f=>({...f,reg:rg(f.vehicle_id),litres:f.litres==null?null:N(f.litres),amount:f.amount==null?null:N(f.amount)}));
 S.inv=inv2;S.veh=veh2;S.set={jc_types:Object.fromEntries(jct.map(j=>[j.code,j.label])),include_proforma:st.include_proforma!==false,pms_km:st.pms_km??null,pms_days:st.pms_days??null,part_wty_months:st.part_wty_months??12,part_wty_km:st.part_wty_km??null,comeback_days:st.comeback_days??30};
}
const CK='ledger-cache-v1';
function writeCache(){try{localStorage.setItem(CK,JSON.stringify({at:Date.now(),user:S.user.id,inv:S.inv,veh:S.veh,set:S.set,inbox:S.inbox||[],pm:S.pm||{},wc:S.wc||[],est:S.est||[],fuel:S.fuel||[]}))}catch(e){}}
function readCache(){try{const c=JSON.parse(localStorage.getItem(CK)||'null');return c&&S.user&&c.user===S.user.id?c:null}catch(e){return null}}
let loading=false;
async function refresh(){if(loading||!S.user)return;loading=true;$('#status').textContent='Updating…';
 try{await loadAll();S.loaded=true;writeCache();$('#status').textContent='Up to date '+new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'});if(!editing)route()}
 catch(e){const c=readCache();$('#status').textContent=!navigator.onLine?'Offline · saved copy'+(c?' from '+new Date(c.at).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'}):''):'Could not load: '+(e.message||e);S.loaded=true;if(!editing)route()}
 finally{loading=false}}

/* ---------- login ---------- */
function showLogin(msg){S.user=null;S.loaded=false;document.body.classList.add('out');document.querySelector('.hero')?.remove();
 app.innerHTML=`<section class="login"><h2>Sign in</h2><p class="mut">Use the login your admin created in the ledger.</p><form id="lf"><label>Email<input id="le" type="email" autocomplete="username" required></label><label>Password<input id="lp" type="password" autocomplete="current-password" required></label><button class="btn p" id="lb">Sign in</button><p id="lm" class="mut" role="alert">${esc(msg||'')}</p></form></section>`;
 $('#lf').onsubmit=async e=>{e.preventDefault();$('#lb').disabled=true;$('#lm').textContent='Signing in…';
  const {data,error}=await sb.auth.signInWithPassword({email:$('#le').value.trim(),password:$('#lp').value});$('#lb').disabled=false;
  if(error){$('#lm').textContent=error.message==='Invalid login credentials'?'Email or password is wrong.':error.message;return}afterLogin(data.user)};$('#le').focus()}
async function afterLogin(u){S.user=u;document.body.classList.remove('out');
 try{const p=await q(sb.from('profiles').select('role').eq('id',u.id).maybeSingle());S.role=p?.role||'viewer'}catch(e){S.role=(readCache()&&S.role)||'viewer'}
 $('#who').textContent=u.email+' · '+S.role;$('#navusers').hidden=S.role!=='admin';
 const c=readCache();if(c){S.inv=c.inv;S.veh=c.veh;S.set=c.set;S.inbox=c.inbox||[];S.pm=c.pm||{};S.wc=c.wc||[];S.est=c.est||[];S.fuel=c.fuel||[];S.loaded=true;route()}
 await refresh()}
$('#signout').onclick=async()=>{await sb.auth.signOut();try{localStorage.removeItem(CK)}catch(e){}showLogin('Signed out.')};
$('#refresh').onclick=()=>refresh();
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&S.user&&!editing)refresh()});
window.addEventListener('online',()=>{if(S.user)refresh()});window.addEventListener('offline',()=>{$('#status').textContent='Offline · saved copy'});
(async()=>{const {data:{session}}=await sb.auth.getSession();if(session&&session.user)afterLogin(session.user);else showLogin()})();

/* ---------- install (PWA) ---------- */
let deferred=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;$('#install').hidden=false});
$('#install').onclick=async()=>{if(!deferred)return;deferred.prompt();await deferred.userChoice;deferred=null;$('#install').hidden=true};
window.addEventListener('appinstalled',()=>{$('#install').hidden=true;toast('Installed. Open it from your Start menu or home screen.')});
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));

}
