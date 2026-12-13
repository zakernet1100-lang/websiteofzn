const SB_URL='https://bldeowwbizncznxbtksv.supabase.co',SB_KEY='sb_publishable_81Q4SrRtbxtHOiNyk-C_VA_8lxhsnxP';
const $=id=>document.getElementById(id);
const toEmail=phone=>phone+'@phone.zakernet.com';
const STATUS={new:'আবেদন জমা হয়েছে',contacted:'যাচাই চলছে',assigned:'টেকনিশিয়ান নিয়োগ',connected:'সংযোগ চালু',closed:'বন্ধ / বাতিল'};
const client=key=>window.supabase.createClient(SB_URL,SB_KEY,{auth:{storageKey:key}});
function show(id){document.querySelectorAll('.view').forEach(v=>v.hidden=v.id!==id);say('')}
function say(t){$('msg').textContent=t}
function el(tag,text,cls){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e}
function onSubmit(id,fn){$(id).onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button.main');b.disabled=true;say('');
try{await fn(e.target)}catch(_){say('ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।')}b.disabled=false}}
const taka=n=>Number(n).toLocaleString('bn-BD')+' ৳';
const day=d=>new Date(d).toLocaleDateString('bn-BD',{timeZone:'Asia/Dhaka',dateStyle:'medium'});
const monthName=d=>new Date(d).toLocaleDateString('bn-BD',{timeZone:'Asia/Dhaka',month:'long',year:'numeric'});
const METHOD={cash:'ক্যাশ',bkash:'বিকাশ',nagad:'নগদ'};
const TSTATUS={open:'খোলা',working:'কাজ চলছে',solved:'সমাধান হয়েছে'};
const CATS={line:'লাইন নেই',speed:'স্পিড কম',bill:'বিল সংক্রান্ত',package:'প্যাকেজ পরিবর্তন',other:'অন্যান্য'};
function h(tag,attrs,...kids){const e=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs||{})){if(v==null||v===false)continue;if(k.startsWith('on'))e[k]=v;else if(k==='class')e.className=v;else if(k==='value')e.dataset.value=v;else e.setAttribute(k,v===true?'':v)}
  e.append(...kids.flat(Infinity).filter(x=>x!=null&&x!==false));
  if(attrs&&attrs.value!=null)e.value=attrs.value;return e}
const card=(...k)=>h('div',{class:'card'},k);
const options=(map,sel)=>Object.entries(map).map(([v,t])=>h('option',{value:v,selected:v===sel},t));
const field=(label,input)=>h('label',{},label,input);
function table(head,rows){return h('div',{class:'card scroll'},h('table',{},h('thead',{},h('tr',{},head.map(x=>h('th',{},x)))),
  h('tbody',{},rows.length?rows.map(r=>h('tr',{},r.map(c=>h('td',{},c)))):h('tr',{},h('td',{colspan:head.length,class:'mute'},'কিছু নেই।')))))}
const ERR={no_account:'এই নম্বরে কোনো অ্যাকাউন্ট নেই। আগে portal-এ সাইন আপ করতে বলুন।',not_allowed:'এই কাজের অনুমতি নেই।',self:'নিজের রোল বদলানো যায় না।',no_invoice:'বিলটি পাওয়া যায়নি বা আগেই পরিশোধ হয়েছে।',too_many:'সীমা পূর্ণ হয়েছে। আগেরগুলো শেষ হোক।',not_pending:'এটি আগেই দেখা হয়েছে।',bad_input:'তথ্য ঠিক করে দিন।'};
const explain=e=>ERR[e.message]||(e.code==='23505'?'এই তথ্য (TrxID বা বিল) আগেই জমা আছে।':'কাজটি হয়নি। আবার চেষ্টা করুন।');
// a form that runs fn once per click and reports errors
function form(fn,submit,...kids){const b=h('button',{class:'main'},submit);const f=h('form',{class:'card'},kids,b);
  f.onsubmit=async e=>{e.preventDefault();b.disabled=true;say('');try{await fn(f.elements)}catch(x){say(explain(x))}b.disabled=false};return f}
function action(label,fn,fill){const b=h('button',{type:'button',class:'sm'+(fill?' fill':'')},label);
  b.onclick=async()=>{b.disabled=true;say('');try{await fn()}catch(x){say(explain(x))}b.disabled=false};return b}
function tabBar(nav,items,current,go){nav.hidden=!items.length;nav.replaceChildren(...items.map(([k,t])=>h('button',{type:'button','aria-current':k===current?'page':null,onclick:()=>go(k)},t)))}
