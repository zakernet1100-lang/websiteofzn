const db=client('zn-admin');
let role=null,tab=null,draft=null;
const get=async q=>{const {data,error}=await q;if(error)throw error;return data};
const rpc=(n,a)=>get(db.rpc(n,a));
const paint=(...k)=>$('app').replaceChildren(...k.flat().filter(Boolean));
const ROLES={superadmin:'Superadmin',collector:'বিল কালেক্টর',technician:'টেকনিশিয়ান'};
const TABS={superadmin:['dash','requests','customers','bills','tickets','staff','content','log','security'],collector:['customers','bills','security'],technician:['requests','tickets','security']};
const NAMES={dash:'ড্যাশবোর্ড',requests:'আবেদন',customers:'গ্রাহক',bills:'বিল',tickets:'টিকিট',staff:'স্টাফ',content:'কনটেন্ট',log:'লগ',security:'নিরাপত্তা'};
function reset(){role=null;tabBar($('tabs'),[],'',()=>{});$('app').replaceChildren()}
async function home(){
  const {data:{session}}=await db.auth.getSession();
  $('logout').hidden=!session;
  if(!session){reset();return show('login')}
  const {data:aal}=await db.auth.mfa.getAuthenticatorAssuranceLevel();
  if(aal&&aal.nextLevel==='aal2'&&aal.currentLevel!=='aal2'){reset();return show('mfa')}
  const {data:staff,error}=await db.from('staff').select('role').eq('user_id',session.user.id).maybeSingle();
  if(error||!staff){await db.auth.signOut();$('logout').hidden=true;reset();show('login');return say('এই অ্যাকাউন্টের অ্যাডমিন অনুমতি নেই।')}
  role=staff.role;show('app');await open_(TABS[role].includes(tab)?tab:TABS[role][0]);
}
async function open_(k){
  tab=k;say('');tabBar($('tabs'),TABS[role].map(x=>[x,NAMES[x]]),k,open_);$('app').replaceChildren(h('p',{class:'mute'},'আনা হচ্ছে…'));
  try{await PAGES[k]()}catch(x){$('app').replaceChildren();say(explain(x))}
}
const title=t=>h('h1',{},t);
const stat=(l,v)=>card(h('span',{class:'mute'},l),h('span',{class:'big'},v));
const thisMonth=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Dhaka'}).slice(0,7);
function csv(name,rows){const q=v=>{let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
  const a=h('a',{href:URL.createObjectURL(new Blob(['﻿'+rows.map(r=>r.map(q).join(',')).join('\n')],{type:'text/csv'})),download:name});a.click();URL.revokeObjectURL(a.href)}
async function all(t,order){let out=[];for(let i=0;;i+=1000){const d=await get(db.from(t).select('*').order(order).range(i,i+999));out=out.concat(d);if(d.length<1000)return out}}
const PAGES={
  async dash(){
    const [cust,inv,pay,req,tic]=await Promise.all([all('customer','code'),all('invoice','id'),all('payment','id'),all('connection_request','created_at'),all('ticket','id')]);
    const m=thisMonth(),num=v=>v.toLocaleString('bn-BD'),sum=a=>a.reduce((s,x)=>s+x.amount,0);
    const months=[...new Set(inv.map(i=>i.month))].sort().reverse().slice(0,6);
    paint(title('ড্যাশবোর্ড'),h('div',{class:'stats'},stat('সক্রিয় গ্রাহক',num(cust.filter(c=>c.status==='active').length)),
        stat('এই মাসের আদায়',taka(sum(pay.filter(p=>p.status==='verified'&&new Date(p.verified_at).toLocaleDateString('en-CA',{timeZone:'Asia/Dhaka'}).startsWith(m))))),
        stat('মোট বকেয়া',taka(sum(inv.filter(i=>!i.paid)))),stat('যাচাই বাকি পেমেন্ট',num(pay.filter(p=>p.status==='pending').length)),
        stat('নতুন আবেদন',num(req.filter(r=>r.status==='new').length)),stat('খোলা টিকিট',num(tic.filter(t=>t.status!=='solved').length))),
      h('h2',{},'মাসভিত্তিক রিপোর্ট'),table(['মাস','বিল','আদায়','বকেয়া'],months.map(mo=>{const x=inv.filter(i=>i.month===mo);return [monthName(mo),taka(sum(x)),taka(sum(x.filter(i=>i.paid))),taka(sum(x.filter(i=>!i.paid)))]})),
      action('সব বিল CSV ডাউনলোড',()=>{const by=new Map(cust.map(c=>[c.user_id,c]));csv('invoices.csv',[['ID','Name','Phone','Month','Amount','Paid'],...inv.map(i=>{const c=by.get(i.user_id)||{};return ['ZN-'+c.code,c.name,c.phone,i.month.slice(0,7),i.amount,i.paid?'yes':'no']})])}));
  },
  async requests(){
    const list=await get(db.from('connection_request').select('*').order('created_at',{ascending:false}).limit(500));
    const box=h('div'),q=h('input',{type:'search',placeholder:'নাম বা মোবাইল নম্বর খুঁজুন','aria-label':'খুঁজুন'});
    const draw=()=>box.replaceChildren(table(['তারিখ','নাম ও মোবাইল','সংযোগ','ঠিকানা','অবস্থা'],list.filter(r=>(r.name+' '+r.phone).toLowerCase().includes(q.value.trim().toLowerCase())).map(r=>{
      const s=h('select',{'aria-label':r.name+' অবস্থা',value:r.status},options(STATUS,r.status));
      s.onchange=async()=>{const {data,error}=await db.from('connection_request').update({status:s.value}).eq('id',r.id).select('id');if(error||!data.length){s.value=r.status;return say('বদলানো যায়নি।')}r.status=s.value};
      return [day(r.created_at),[h('div',{},r.name),h('a',{href:'tel:'+r.phone},r.phone),r.alt_phone&&h('div',{class:'mute'},'বিকল্প: '+r.alt_phone),!r.user_id&&h('div',{class:'mute'},'ওয়েবসাইট ফর্ম থেকে')],
        [h('div',{},r.conn_type),h('div',{class:'mute'},r.package||'-')],[r.address,r.union_name].filter(Boolean).join(', '),
        [s,role==='superadmin'&&action('গ্রাহক বানান',()=>{draft={phone:r.phone,name:r.name,address:[r.address,r.union_name].filter(Boolean).join(', '),package:r.package};return open_('customers')})]];
    })));
    q.oninput=draw;draw();paint(title('সংযোগের আবেদন'),q,box);
  },
  async customers(){
    const [list,pk]=await Promise.all([all('customer','code'),get(db.from('package').select('*').order('price'))]);
    const d=draft||{};draft=null;
    let f=null;
    if(role==='superadmin'){
      const sel=h('select',{name:'package'},h('option',{value:''},'বিশেষ প্যাকেজ'),pk.map(p=>h('option',{value:p.name},p.name)));
      const inp=(n,a)=>h('input',{name:n,...a});
      f=form(async e=>{await rpc('save_customer',{p_phone:e.phone.value,p_name:e.name.value,p_address:e.address.value,p_package:e.package.value||null,p_fee:+e.fee.value,p_discount:+e.discount.value||0,p_discount_until:e.until.value||null,p_status:e.status.value});await open_('customers')},'সংরক্ষণ করুন',
        h('h2',{},'গ্রাহক যোগ বা সম্পাদনা'),h('p',{class:'mute'},'যোগ করার আগে ফোন করে নিশ্চিত হোন নম্বরটা সত্যিই এই গ্রাহকের।'),
        h('div',{class:'form'},field('মোবাইল',inp('phone',{required:true,pattern:'01[0-9]{9}'})),field('নাম',inp('name',{required:true})),field('ঠিকানা',inp('address',{})),field('প্যাকেজ',sel),
          field('মাসিক বিল (৳)',inp('fee',{type:'number',min:0,required:true})),field('ছাড় (%)',inp('discount',{type:'number',min:0,max:100,value:0})),field('ছাড় কোন মাস পর্যন্ত',inp('until',{type:'date'})),
          field('অবস্থা',h('select',{name:'status'},options({active:'সক্রিয়',suspended:'বন্ধ'})))));
      const e=f.elements;
      sel.onchange=()=>{const p=pk.find(p=>p.name===sel.value);if(p)e.fee.value=p.price};
      f.fill=c=>{e.phone.value=c.phone;e.name.value=c.name;e.address.value=c.address||'';sel.value=c.package||'';sel.onchange();if(c.monthly_fee!=null){e.fee.value=c.monthly_fee;e.discount.value=c.discount_pct;e.until.value=c.discount_until||'';e.status.value=c.status}f.scrollIntoView()};
    }
    const box=h('div'),q=h('input',{type:'search',placeholder:'নাম, মোবাইল বা আইডি খুঁজুন','aria-label':'খুঁজুন'});
    const draw=()=>box.replaceChildren(table(['আইডি','নাম ও মোবাইল','প্যাকেজ','বিল','অবস্থা',''],list.filter(c=>('zn-'+c.code+' '+c.name+' '+c.phone).toLowerCase().includes(q.value.trim().toLowerCase())).map(c=>
      ['ZN-'+c.code,[h('div',{},c.name),h('a',{href:'tel:'+c.phone},c.phone)],c.package||'বিশেষ',taka(c.monthly_fee)+(c.discount_pct?` (−${c.discount_pct}%)`:''),c.status==='active'?'সক্রিয়':'বন্ধ',f&&action('সম্পাদনা',()=>f.fill(c))])));
    q.oninput=draw;draw();paint(title('গ্রাহক'),f,q,box);
    if(f&&d.phone)f.fill(list.find(c=>c.phone===d.phone)||d);
  },
  async bills(){
    const [cust,inv,pay]=await Promise.all([all('customer','code'),all('invoice','id'),all('payment','id')]);
    const by=new Map(cust.map(c=>[c.user_id,c])),who=u=>{const c=by.get(u)||{};return [h('div',{},`ZN-${c.code} ${c.name}`),h('a',{href:'tel:'+c.phone},c.phone)]};
    const pending=pay.filter(p=>p.status==='pending');
    const gen=role==='superadmin'&&form(async e=>{const n=await rpc('generate_invoices',{p_month:e.month.value+'-01'});await open_('bills');say(n+' টি বিল তৈরি হলো।')},'বিল তৈরি করুন',field('কোন মাসের বিল',h('input',{name:'month',type:'month',required:true,value:thisMonth()})));
    const review=(p,ok)=>async()=>{await rpc('review_payment',{p_payment:p.id,p_ok:ok});await open_('bills')};
    paint(title('বিল ও পেমেন্ট'),gen,h('h2',{},'যাচাই বাকি পেমেন্ট'),
      table(['গ্রাহক','মাধ্যম ও TrxID','টাকা',''],pending.map(p=>[who(p.user_id),METHOD[p.method]+' · '+p.trx_id,taka(p.amount),role==='superadmin'?[action('গ্রহণ',review(p,true),true),' ',action('বাতিল',review(p,false))]:'Superadmin যাচাই করবেন'])),
      h('h2',{},'বকেয়া বিল'),
      table(['গ্রাহক','মাস','টাকা',''],inv.filter(i=>!i.paid).map(i=>[who(i.user_id),monthName(i.month),taka(i.amount),pending.some(p=>p.invoice_id===i.id)?'যাচাই চলছে':action('ক্যাশ পেলাম',async()=>{if(!confirm(taka(i.amount)+' ক্যাশ পেয়েছেন?'))return;await rpc('collect_cash',{p_invoice:i.id});await open_('bills')},true)])));
  },
  async tickets(){
    const [list,staff,cust]=await Promise.all([get(db.from('ticket').select('*,ticket_message(*)').order('created_at',{ascending:false}).limit(100)),rpc('staff_list'),all('customer','code')]);
    const by=new Map(cust.map(c=>[c.user_id,c]));
    paint(title('টিকিট'),list.length?list.map(t=>{const c=by.get(t.user_id)||{};
      const st=h('select',{'aria-label':'অবস্থা',value:t.status},options(TSTATUS,t.status));
      const as=h('select',{'aria-label':'দায়িত্ব'},h('option',{value:''},'কাউকে দেওয়া হয়নি'),staff.map(s=>h('option',{value:s.user_id,selected:s.user_id===t.assigned_to},(s.name||s.phone)+' · '+ROLES[s.role])));
      st.onchange=as.onchange=async()=>{try{await rpc('set_ticket',{p_ticket:t.id,p_status:st.value,p_assignee:as.value||null});say('সংরক্ষণ হলো।')}catch(x){say(explain(x))}};
      return form(async e=>{await rpc('reply_ticket',{p_ticket:t.id,p_body:e.body.value});await open_('tickets')},'উত্তর পাঠান',
        h('h2',{},`#${t.id} ${t.subject}`),h('p',{class:'mute'},`${CATS[t.category]} · ZN-${c.code} ${c.name} · ${c.phone} · ${day(t.created_at)}`),h('div',{class:'form'},st,as),
        t.ticket_message.sort((a,b)=>a.id-b.id).map(m=>h('p',{class:'bubble'+(m.from_staff?' staff':'')},(m.from_staff?'স্টাফ: ':'গ্রাহক: ')+m.body)),
        field('উত্তর',h('input',{name:'body',required:true,maxlength:1000})));
    }):card(h('p',{class:'mute'},'কোনো টিকিট নেই।')));
  },
  async staff(){
    const list=await rpc('staff_list');
    paint(title('স্টাফ ও রোল'),form(async e=>{await rpc('set_staff',{p_phone:e.phone.value,p_role:e.role.value});await open_('staff')},'রোল দিন',
        h('p',{class:'mute'},'স্টাফকে আগে portal-এ সাইন আপ করতে হবে।'),field('মোবাইল',h('input',{name:'phone',required:true,pattern:'01[0-9]{9}'})),field('রোল',h('select',{name:'role'},options(ROLES,'technician')))),
      table(['নাম','মোবাইল','রোল',''],list.map(s=>[s.name,s.phone,ROLES[s.role],action('বাদ দিন',async()=>{if(!confirm(s.phone+' কে স্টাফ থেকে বাদ দেবেন?'))return;await rpc('set_staff',{p_phone:s.phone,p_role:null});await open_('staff')})])));
  },
  async content(){
    const [notes,pk,cov]=await Promise.all([get(db.from('notice').select('*').order('created_at',{ascending:false}).limit(30)),get(db.from('package').select('*').order('price')),get(db.from('coverage').select('*').order('village'))]);
    const unions=Object.fromEntries(['ফতুল্লা','কুতুবপুর','কাশীপুর','এনায়েতনগর','বক্তাবলী'].map(u=>[u,u]));
    paint(title('কনটেন্ট'),
      form(async e=>{await rpc('save_notice',{p_id:null,p_title:e.title.value,p_body:e.body.value,p_active:true});await open_('content')},'নোটিশ প্রকাশ করুন',h('h2',{},'নোটিশ'),field('শিরোনাম',h('input',{name:'title',required:true,minlength:2,maxlength:120})),field('বিস্তারিত',h('textarea',{name:'body',rows:3,maxlength:1000}))),
      table(['নোটিশ','অবস্থা',''],notes.map(n=>[n.title,n.active?'দেখাচ্ছে':'লুকানো',action(n.active?'লুকান':'দেখান',async()=>{await rpc('save_notice',{p_id:n.id,p_title:n.title,p_body:n.body,p_active:!n.active});await open_('content')})])),
      form(async e=>{await rpc('save_package',{p_name:e.name.value.trim(),p_mbps:+e.mbps.value,p_price:+e.price.value,p_active:e.active.checked});await open_('content')},'প্যাকেজ সংরক্ষণ',h('h2',{},'প্যাকেজ (portal-এর জন্য)'),
        h('div',{class:'form'},field('নাম',h('input',{name:'name',required:true,maxlength:40,list:'pkn'})),field('Mbps',h('input',{name:'mbps',type:'number',min:1,required:true})),field('দাম',h('input',{name:'price',type:'number',min:0,required:true})),field('চালু',h('input',{name:'active',type:'checkbox',checked:true}))),
        h('datalist',{id:'pkn'},pk.map(p=>h('option',{value:p.name})))),
      table(['প্যাকেজ','Mbps','দাম','অবস্থা'],pk.map(p=>[p.name,String(p.mbps),taka(p.price),p.active?'চালু':'বন্ধ'])),
      form(async e=>{await rpc('set_coverage',{p_union:e.union.value,p_village:e.village.value,p_add:true});await open_('content')},'এলাকা যোগ করুন',h('h2',{},'কভারেজ এলাকা'),field('ইউনিয়ন',h('select',{name:'union'},options(unions,'কুতুবপুর'))),field('গ্রাম',h('input',{name:'village',required:true,minlength:2,maxlength:60}))),
      table(['ইউনিয়ন','গ্রাম',''],cov.map(c=>[c.union_name,c.village,action('বাদ দিন',async()=>{if(!confirm(c.village+' বাদ দেবেন?'))return;await rpc('set_coverage',{p_union:c.union_name,p_village:c.village,p_add:false});await open_('content')})])));
  },
  async log(){
    const list=await get(db.from('activity_log').select('*').order('id',{ascending:false}).limit(200));
    const staff=new Map((await rpc('staff_list')).map(s=>[s.user_id,s.name||s.phone]));
    paint(title('Activity log'),table(['সময়','কে','কাজ','বিস্তারিত'],list.map(l=>[new Date(l.at).toLocaleString('bn-BD',{timeZone:'Asia/Dhaka'}),staff.get(l.actor)||'-',l.action,l.detail])));
  },
  async security(){
    const {data,error}=await db.auth.mfa.listFactors();if(error)throw error;
    const on=data.totp.find(f=>f.status==='verified');
    const box=h('div',{class:'view'});
    if(on)box.append(card(h('p',{},'দুই ধাপের যাচাই চালু আছে।'),action('বন্ধ করুন',async()=>{if(!confirm('2FA বন্ধ করবেন?'))return;const r=await db.auth.mfa.unenroll({factorId:on.id});if(r.error)throw r.error;await open_('security')})));
    else box.append(card(h('p',{},'Google Authenticator দিয়ে দুই ধাপের যাচাই চালু করুন।'),action('চালু করুন',async()=>{
      for(const f of data.all.filter(f=>f.status!=='verified'))await db.auth.mfa.unenroll({factorId:f.id});
      const r=await db.auth.mfa.enroll({factorType:'totp'});if(r.error)throw r.error;
      box.replaceChildren(form(async e=>{const v=await db.auth.mfa.challengeAndVerify({factorId:r.data.id,code:e.code.value});if(v.error)return say('কোড সঠিক নয়।');await open_('security')},'নিশ্চিত করুন',
        h('p',{},'অ্যাপে QR স্ক্যান করুন, তারপর কোড দিন।'),h('img',{class:'qr',alt:'QR কোড',src:r.data.totp.qr_code}),h('p',{class:'mute'},'বা লিখে দিন: '+r.data.totp.secret),field('কোড',h('input',{name:'code',required:true,pattern:'[0-9]{6}',inputmode:'numeric'}))))},true)));
    paint(title('নিরাপত্তা'),box,form(async e=>{const r=await db.auth.updateUser({password:e.p.value});if(r.error)throw r.error;e.p.value='';say('পাসওয়ার্ড বদলেছে।')},'পাসওয়ার্ড বদলান',field('নতুন পাসওয়ার্ড',h('input',{name:'p',type:'password',minlength:8,required:true,autocomplete:'new-password'}))));
  }
};
onSubmit('loginForm',async f=>{
  const {error}=await db.auth.signInWithPassword({email:toEmail(f.phone.value),password:f.password.value});
  if(error)return say('মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়।');
  f.reset();await home();
});
onSubmit('mfaForm',async f=>{
  const {data}=await db.auth.mfa.listFactors();
  const r=await db.auth.mfa.challengeAndVerify({factorId:data.totp[0].id,code:f.code.value});
  if(r.error)return say('কোড সঠিক নয়।');
  f.reset();await home();
});
$('logout').onclick=async()=>{await db.auth.signOut();tab=null;await home()};
home();
