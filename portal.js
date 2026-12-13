const db=client('zn-client');
let tab='home',me=null;
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>show(b.dataset.go));
const get=async q=>{const {data,error}=await q;if(error)throw error;return data};
const rpc=(n,a)=>get(db.rpc(n,a));
async function home(){
  const {data:{session}}=await db.auth.getSession();
  $('logout').hidden=!session;
  tabBar($('tabs'),[],'',()=>{});
  if(!session){$('notices').replaceChildren();return show(location.hash==='#signup'?'signup':'login')}
  try{
    const uid=session.user.id;
    me=await get(db.from('customer').select('*').eq('user_id',uid).maybeSingle());
    if(me){show('app');return open_(tab)}
    $('notices').replaceChildren();
    const data=await get(db.from('connection_request').select('*').eq('user_id',uid).order('created_at',{ascending:false}).limit(1));
    if(!data.length){await loadPackages();return show('request')}
    render(data[0]);
  }catch(_){show('app');$('app').replaceChildren();say('তথ্য আনা যায়নি। একটু পরে আবার চেষ্টা করুন।')}
}
async function loadPackages(){
  const list=await get(db.from('package').select('*').eq('active',true).order('price'));
  $('pkg').replaceChildren(new Option('পরে ঠিক করব',''),...list.map(p=>new Option(`${p.name.replace('ZakerNet ','')} · ${p.mbps} Mbps · ${p.price} টাকা`,p.name)));
}
function render(r){
  show('status');
  $('sumTitle').textContent=r.conn_type+(r.package?' · '+r.package:'');
  $('sumText').textContent=[r.address,r.union_name].filter(Boolean).join(', ');
  $('sumBadge').textContent=STATUS[r.status];
  const order=['new','contacted','assigned','connected'],at=order.indexOf(r.status);
  $('stepCard').hidden=at<0;
  $('steps').replaceChildren(...order.map((s,i)=>{const done=i<=0||i<at||r.status==='connected';
    return h('li',{class:done?'done':i===at?'now':''},h('b',{},done?'✓':String(i+1)),h('span',{},STATUS[s]))}));
  $('again').hidden=r.status!=='closed';
}
const TABS=[['home','হোম'],['bills','বিল'],['support','সাপোর্ট'],['profile','প্রোফাইল']];
async function open_(k){
  tab=k;say('');tabBar($('tabs'),TABS,k,open_);
  try{await PAGES[k]()}catch(x){say(explain(x))}
}
const paint=(...k)=>$('app').replaceChildren(...k.flat().filter(Boolean));
const PAGES={
  async home(){
    const [inv,notes]=await Promise.all([get(db.from('invoice').select('*').eq('paid',false)),get(db.from('notice').select('*').eq('active',true).order('created_at',{ascending:false}).limit(3))]);
    const due=inv.reduce((s,i)=>s+i.amount,0);
    $('notices').replaceChildren(...notes.map(n=>card(h('h2',{},'📢 '+n.title),h('p',{},n.body))));
    paint(card(h('div',{class:'row'},h('h2',{},me.name),h('span',{class:'badge'},me.status==='active'?'সক্রিয়':'বন্ধ')),h('p',{class:'mute'},`গ্রাহক আইডি ZN-${me.code}`),h('p',{},me.package||'বিশেষ প্যাকেজ')),
      card(h('p',{class:'mute'},'বকেয়া'),h('p',{class:'big'},taka(due)),due?action('বিল দেখুন',()=>open_('bills'),true):h('p',{class:'mute'},'কোনো বকেয়া নেই।')));
  },
  async bills(){
    $('notices').replaceChildren();
    const [inv,pay]=await Promise.all([get(db.from('invoice').select('*').order('month',{ascending:false}).limit(36)),get(db.from('payment').select('*').order('created_at',{ascending:false}).limit(60))]);
    paint(h('p',{class:'mute noprint'},'বিকাশ/নগদে পাঠানোর আগে হটলাইনে ফোন করে সঠিক নম্বর জেনে নিন। টাকা পাঠিয়ে নিচে TrxID জমা দিন।'),
      inv.length?inv.map(i=>{
        const p=pay.find(p=>p.invoice_id===i.id&&p.status!=='rejected'),bad=!p&&pay.find(p=>p.invoice_id===i.id);
        const head=h('div',{class:'row'},h('h2',{},monthName(i.month)),h('span',{class:'badge'},i.paid?'পরিশোধিত':p?'যাচাই চলছে':'বকেয়া'));
        if(i.paid)return card(head,h('p',{},taka(i.amount)),p&&h('p',{class:'mute'},`রসিদ #${p.id} · ${METHOD[p.method]} ${p.trx_id||''} · ${day(p.verified_at||p.created_at)}`),action('রসিদ প্রিন্ট',()=>window.print()));
        if(p)return card(head,h('p',{},taka(i.amount)),h('p',{class:'mute'},`${METHOD[p.method]} · ${p.trx_id}`));
        return form(async f=>{await rpc('submit_payment',{p_invoice:i.id,p_method:f.method.value,p_trx:f.trx.value});await open_('bills')},'পেমেন্ট জমা দিন',
          head,h('p',{class:'big'},taka(i.amount)),bad&&h('p',{class:'msg'},'আগের TrxID গ্রহণ হয়নি। আবার দিন।'),
          field('মাধ্যম',h('select',{name:'method'},options({bkash:'বিকাশ',nagad:'নগদ'}))),field('TrxID',h('input',{name:'trx',required:true,minlength:6,maxlength:40})));
      }):card(h('p',{class:'mute'},'এখনো কোনো বিল তৈরি হয়নি।')));
  },
  async support(){
    $('notices').replaceChildren();
    const list=await get(db.from('ticket').select('*,ticket_message(*)').order('created_at',{ascending:false}).limit(20));
    paint(form(async f=>{await rpc('open_ticket',{p_category:f.cat.value,p_subject:f.subject.value,p_body:f.body.value});await open_('support')},'অভিযোগ পাঠান',
        h('h2',{},'নতুন অভিযোগ বা অনুরোধ'),field('ধরন',h('select',{name:'cat'},options(CATS))),field('বিষয়',h('input',{name:'subject',required:true,minlength:3,maxlength:120})),field('বিস্তারিত',h('textarea',{name:'body',rows:3,required:true,maxlength:1000}))),
      list.map(t=>form(async f=>{await rpc('reply_ticket',{p_ticket:t.id,p_body:f.body.value});await open_('support')},'উত্তর পাঠান',
        h('div',{class:'row'},h('h2',{},t.subject),h('span',{class:'badge'},TSTATUS[t.status])),h('p',{class:'mute'},`#${t.id} · ${CATS[t.category]} · ${day(t.created_at)}`),
        t.ticket_message.sort((a,b)=>a.id-b.id).map(m=>h('p',{class:'bubble'+(m.from_staff?' staff':'')},(m.from_staff?'জাকের নেট: ':'আপনি: ')+m.body)),
        field('আপনার উত্তর',h('input',{name:'body',required:true,maxlength:1000})))));
  },
  async profile(){
    $('notices').replaceChildren();
    paint(card(h('h2',{},me.name),h('p',{},me.phone),h('p',{},me.address||'-'),h('p',{class:'mute'},'তথ্য বদলাতে সাপোর্টে অনুরোধ পাঠান।')),
      form(async f=>{
        if(f.p1.value!==f.p2.value)return say('দুইবার দেওয়া পাসওয়ার্ড মিলছে না।');
        const {error}=await db.auth.updateUser({password:f.p1.value});if(error)throw error;
        f.p1.value=f.p2.value='';say('পাসওয়ার্ড বদলেছে।');
      },'পাসওয়ার্ড বদলান',h('h2',{},'পাসওয়ার্ড'),field('নতুন পাসওয়ার্ড',h('input',{name:'p1',type:'password',minlength:8,required:true,autocomplete:'new-password'})),field('আবার দিন',h('input',{name:'p2',type:'password',required:true,autocomplete:'new-password'}))));
  }
};
onSubmit('loginForm',async f=>{
  const {error}=await db.auth.signInWithPassword({email:toEmail(f.phone.value),password:f.password.value});
  if(error)return say('মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়।');
  f.reset();tab='home';await home();
});
onSubmit('signupForm',async f=>{
  if(f.password.value!==f.again.value)return say('দুইবার দেওয়া পাসওয়ার্ড মিলছে না।');
  const res=await fetch(SB_URL+'/functions/v1/client-signup',{method:'POST',headers:{apikey:SB_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({name:f.elements.name.value,phone:f.phone.value,password:f.password.value})});
  if(!res.ok)return say({409:'এই নম্বরে আগেই অ্যাকাউন্ট আছে। সাইন ইন করুন।',429:'অনেকবার চেষ্টা হয়েছে। এক ঘণ্টা পরে আবার করুন।',400:'তথ্য ঠিক করে দিন। সহজ পাসওয়ার্ড দেবেন না।'}[res.status]||'অ্যাকাউন্ট খোলা যায়নি। হটলাইনে ফোন করুন।');
  const {error}=await db.auth.signInWithPassword({email:toEmail(f.phone.value),password:f.password.value});
  if(error){show('login');return say('অ্যাকাউন্ট হয়েছে। এখন সাইন ইন করুন।')}
  f.reset();await home();
});
onSubmit('requestForm',async f=>{
  const {data:{session}}=await db.auth.getSession();
  if(!session)return home();
  const phone=session.user.email.split('@')[0];
  const {error}=await db.from('connection_request').insert({user_id:session.user.id,phone,name:session.user.user_metadata.name||phone,
    conn_type:f.conn_type.value,package:f.package.value||null,union_name:f.union_name.value,address:f.address.value.trim(),alt_phone:f.alt_phone.value||null});
  if(error&&error.code!=='23505')return say('আবেদন জমা হয়নি। তথ্য দেখে আবার চেষ্টা করুন।');
  f.reset();await home();
});
$('logout').onclick=async()=>{await db.auth.signOut();me=null;tab='home';$('app').replaceChildren();await home()};
$('refresh').onclick=home;
$('again').onclick=async()=>{await loadPackages();show('request')};
home();
