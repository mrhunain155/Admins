const db=supabase.createClient(ENV.url,ENV.key),$=s=>document.querySelector(s),a=$('#app');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`),rs=n=>'Rs '+Number(n).toLocaleString('en-PK');
const all=async(t,s='*')=>{const {data,error}=await db.from(t).select(s).order('id',{ascending:false});if(error)alert(error.message);return data||[]};
const run=async p=>{const r=await p;if(r.error)alert(r.error.message);await route();return !r.error};
const del=(t,id)=>confirm('Delete this?')&&run(db.from(t).delete().eq('id',id));
const opts=(l,v)=>l.map(x=>`<option value="${x.id}" ${x.id==v?'selected':''}>${esc(x.name)}</option>`).join('');
const table=(h,r)=>`<div class="card"><table><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${r.map(x=>`<tr>${x.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
const bal=(l,id)=>l.filter(x=>x.customer_id===id).reduce((s,x)=>s+(x.type==='udhaar'?+x.amount:x.type==='repayment'?-x.amount:0),0);
const sum=(l,f)=>l.filter(f).reduce((s,x)=>s+Number(x.amount??x.total),0);
const onForm=fn=>$('form').onsubmit=e=>{e.preventDefault();fn(Object.fromEntries(new FormData(e.target)),e.target)};
function login(){$('#nav').innerHTML='Admin sign in';a.innerHTML='<form style="max-width:340px"><input name="email" type="email" placeholder="Admin email" required><input name="password" type="password" placeholder="Password" required><button>Sign in</button></form>';
 onForm(async f=>{const {error}=await db.auth.signInWithPassword(f);error?alert(error.message):route()})}
const out=async()=>{await db.auth.signOut();login()};
const pages={
async dashboard(){const [o,p,l]=await Promise.all([all('orders'),all('products'),all('ledger')]);
 const done=o.filter(x=>x.status==='delivered'),today=new Date().toDateString();
 const c=[['Delivered sales',rs(sum(done,()=>1))],['Ordered today',rs(sum(o,x=>x.status!=='cancelled'&&new Date(x.created_at).toDateString()===today))],['Pending orders',o.filter(x=>x.status==='pending').length],['Udhaar outstanding',rs(sum(l,x=>x.type==='udhaar')-sum(l,x=>x.type==='repayment'))],['Low stock (5 or less)',p.filter(x=>x.stock<=5).map(x=>esc(x.name)).join(', ')||'None']];
 a.innerHTML='<div class="grid">'+c.map(([k,v])=>`<div class="card">${k}<p class="price">${v}</p></div>`).join('')+'</div>'},
async products(edit){const [p,c]=await Promise.all([all('products'),all('categories')]),e=p.find(x=>x.id===edit)||{};
 a.innerHTML=`<h1>${e.id?'Edit':'Add'} product</h1><form><input name="name" placeholder="Name" value="${esc(e.name)}" required><select name="category_id">${opts(c,e.category_id)}</select><input name="unit" placeholder="Unit, e.g. 5 kg" value="${esc(e.unit)}" required><input name="price" type="number" min="0" step="0.01" placeholder="Price (Rs)" value="${e.price??''}" required><input name="stock" type="number" min="0" placeholder="Stock" value="${e.stock??''}" required><textarea name="description" placeholder="Description">${esc(e.description)}</textarea><label>Image <input name="file" type="file" accept="image/*"></label><label><input name="active" type="checkbox" ${e.active===false?'':'checked'}> Visible in shop</label><button>Save product</button></form>`+
 table(['Product','Price','Stock',''],p.map(x=>[esc(x.name),rs(x.price),x.stock,`<button onclick="pages.products(${x.id})">Edit</button> <button onclick="del('products',${x.id})">Delete</button>`]));
 onForm(async(f,form)=>{const file=form.file.files[0];delete f.file;f.active=form.active.checked;f.category_id=f.category_id||null;
  if(file){const path=crypto.randomUUID()+'.'+file.name.split('.').pop(),s=db.storage.from('products'),{error}=await s.upload(path,file);if(error)return alert(error.message);f.image_url=s.getPublicUrl(path).data.publicUrl}
  run(e.id?db.from('products').update(f).eq('id',e.id):db.from('products').insert(f))})},
async categories(){const c=await all('categories');
 a.innerHTML='<form><input name="name" placeholder="New category" required><button>Add category</button></form>'+table(['Name',''],c.map(x=>[esc(x.name),`<button onclick="rename(${x.id})">Rename</button> <button onclick="del('categories',${x.id})">Delete</button>`]));
 onForm(f=>run(db.from('categories').insert(f)))},
async orders(){const [o,l]=await Promise.all([all('orders','*,customers(name),order_items(*)'),all('ledger')]);
 a.innerHTML=o.map(x=>{const paid=l.find(y=>y.order_id===x.id);return `<div class="card"><b>#${x.id} ${esc(x.customers?.name)}</b>, ${rs(x.total)}<div>${esc(x.phone)}, ${esc(x.address)}</div>${x.order_items.map(i=>`<div>${i.qty} × ${esc(i.name)}</div>`).join('')}<select onchange="run(db.rpc('set_order_status',{p_id:${x.id},p_status:this.value}))">${['pending','confirmed','out_for_delivery','delivered','cancelled'].map(s=>`<option ${s===x.status?'selected':''}>${s}</option>`).join('')}</select> ${paid?(paid.type==='udhaar'?'On udhaar':'Paid'):x.status==='delivered'?['cash','easypaisa','jazzcash','bank','udhaar'].map(m=>`<button onclick="settle(${x.id},'${x.customer_id}',${x.total},'${m}')">${m}</button>`).join(' '):''}</div>`}).join('')||'No orders yet.'},
async customers(edit){const [c,l]=await Promise.all([all('customers','*'),all('ledger')]),e=c.find(x=>x.id===edit)||{};
 a.innerHTML=`<h1>${e.id?'Edit':'Add'} customer</h1><form><input name="name" placeholder="Name" value="${esc(e.name)}" required><input name="phone" placeholder="Phone" value="${esc(e.phone)}"><input name="address" placeholder="Address" value="${esc(e.address)}"><button>Save customer</button></form>`+table(['Name','Phone','Udhaar',''],c.map(x=>[esc(x.name),esc(x.phone),rs(bal(l,x.id)),`<button onclick="pages.customers('${x.id}')">Edit</button>`]));
 onForm(f=>run(e.id?db.from('customers').update(f).eq('id',e.id):db.from('customers').insert(f)))},
async payments(from='',to=''){const [all_,c]=await Promise.all([all('ledger','*,customers(name)'),all('customers')]);
 const l=all_.filter(x=>{const d=new Date(x.created_at).toLocaleDateString('en-CA');return(!from||d>=from)&&(!to||d<=to)});
 a.innerHTML=`<h1>Udhaar and payments</h1><form><select name="customer_id">${opts(c)}</select><select name="type"><option value="udhaar">Udhaar given</option><option value="repayment">Repayment received</option></select><input name="amount" type="number" min="1" step="0.01" placeholder="Amount (Rs)" required><select name="method"><option value="">No method (udhaar)</option><option>cash</option><option>easypaisa</option><option>jazzcash</option><option>bank</option></select><input name="note" placeholder="Note"><button>Save entry</button></form><p>Report from <input id="f" type="date" value="${from}"> to <input id="t" type="date" value="${to}"></p><p>Received: <b>${rs(sum(l,x=>x.type!=='udhaar'))}</b>, udhaar given: <b>${rs(sum(l,x=>x.type==='udhaar'))}</b></p>`+table(['Date','Customer','Type','Amount','Method',''],l.map(x=>[new Date(x.created_at).toLocaleDateString('en-PK'),esc(x.customers?.name),x.type,rs(x.amount),x.method||'',`<button onclick="del('ledger',${x.id})">Delete</button>`]));
 $('#f').onchange=$('#t').onchange=()=>pages.payments($('#f').value,$('#t').value);
 onForm(f=>{if(f.type==='repayment'&&!f.method)return alert('Choose a payment method');f.method=f.type==='udhaar'?null:f.method;run(db.from('ledger').insert(f))})}
};
const settle=(order_id,customer_id,amount,m)=>confirm(`Record ${rs(amount)} as ${m}?`)&&run(db.from('ledger').insert({order_id,customer_id,amount,type:m==='udhaar'?'udhaar':'order_payment',method:m==='udhaar'?null:m}));
const rename=id=>{const name=prompt('New name')?.trim();if(name)run(db.from('categories').update({name}).eq('id',id))};
async function route(){const {data:{session}}=await db.auth.getSession();if(!session)return login();
 const {data:ok}=await db.rpc('is_admin');if(!ok){await db.auth.signOut();alert('This account is not an admin.');return login()}
 $('#nav').innerHTML=Object.keys(pages).map(p=>`<a href="#${p}"><button>${p}</button></a>`).join('')+'<button onclick="out()">Sign out</button>';
 await (pages[location.hash.slice(1)]||pages.dashboard)()}
onhashchange=route;route();
