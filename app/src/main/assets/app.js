'use strict';
const $=s=>document.querySelector(s),el=$('#app'),modal=$('#modal'),native=window.ArthaNative;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let D=L.initial(),readError=false,tab='Home',page='',m=L.month(),filter='All',search='',toastTimer,undo=null,lock=native?.isLocked()||false;
try{let raw=native?.load()||'';if(raw==='!ERROR!')throw Error('Read failed');if(raw)D=L.validate(JSON.parse(raw));}catch(e){readError=true;}
const title=s=>s.charAt(0).toUpperCase()+s.slice(1);
const fmt=(n)=>new Intl.NumberFormat(D.currency==='INR'?'en-IN':'en-US',{style:'currency',currency:D.currency,minimumFractionDigits:n%100===0?0:2,maximumFractionDigits:2}).format(n/100);
const num=n=>n===undefined?'':String(n/100);
const opt=(v,label,selected)=>'<option value="'+esc(v)+'"'+(v===selected?' selected':'')+'>'+esc(label)+'</option>';
const btn=(label,act,id='',cls='primary')=>'<button class="'+cls+'" data-act="'+esc(act)+'" data-id="'+esc(id)+'">'+esc(label)+'</button>';
const metric=(label,n)=>'<div class="card"><div class="label">'+esc(label)+'</div><div class="metric">'+esc(fmt(n))+'</div></div>';
const section=(label,button='')=>'<div class="section"><h2>'+esc(label)+'</h2>'+button+'</div>';
const panel=(s)=>'<div class="card">'+s+'</div>';
const empty=s=>'<div class="empty">'+esc(s)+'</div>';
const progress=(v,max)=>'<div class="progress"><i class="'+(v>max?'over':'')+'" style="width:'+Math.min(100,Math.max(0,max>0?v/max*100:0))+'%"></i></div>';
const monthName=()=>new Date(m+'-01T12:00:00').toLocaleDateString('en-IN',{month:'long',year:'numeric'});
const monthBar=()=>'<div class="month">'+btn('‹','month','-1','')+'<span>'+esc(monthName())+'</span>'+btn('›','month','1','')+'</div>';
const walletName=id=>D.wallets.find(w=>w.id===id)?.name||'Wallet';
const categoryIcon=c=>({Food:'◉',Travel:'↔',Shopping:'▣',Health:'+',Rent:'⌂',Bills:'≡',Education:'▤',Entertainment:'▷'})[c]||'•';
const assets=['Mutual fund','Indian stock','International stock / ETF','Gold','Bond','FD / RD','PPF / EPF','NPS','Crypto','Other'];
const copy=x=>JSON.parse(JSON.stringify(x));
function save(change,backup=false){
 if(readError&&!backup){showToast('Restore a valid backup before saving.');return false;}
 try{let n=copy(D);change(n);L.validate(n);if(native&&!native.save(JSON.stringify(n),fmt(L.daily(n))))throw Error('Could not save data');D=n;readError=false;render();return true;}catch(e){showToast(e.message||'Could not save data');return false;}
}
function showToast(msg,action){clearTimeout(toastTimer);const t=$('#toast');t.innerHTML='<span>'+esc(msg)+'</span>'+(action?'<button data-act="undo">Undo</button>':'');t.hidden=false;undo=action||null;toastTimer=setTimeout(()=>{t.hidden=true;undo=null},5500);}
function openPage(p){page=p;render();window.scrollTo(0,0)}
function txRow(t){
 const pos=L.positive.includes(t.kind),sign=t.kind==='transfer'?'':pos?'+':'−';
 const desc=t.note|| (t.kind==='expense'?t.category:title(t.kind));
 return '<div class="item transaction" data-act="editTx" data-id="'+esc(t.id)+'"><div class="badge">'+esc(t.kind==='expense'?categoryIcon(t.category):t.kind==='transfer'?'⇄':pos?'↙︎':'↗︎')+'</div><div class="desc"><strong>'+esc(desc)+'</strong><small>'+esc(t.date+' · '+walletName(t.wallet)+(t.kind==='transfer'?' → '+walletName(t.target):''))+'</small></div><div class="amt '+(pos?'positive':'')+'">'+sign+esc(fmt(t.amount))+'</div></div>';
}
function sorted(xs){return [...xs].sort((a,b)=>b.date.localeCompare(a.date)|| (b.created||0)-(a.created||0));}
function home(){
 const planned=L.planned(D,m),spent=L.expenses(D,m),budgetSpent=L.budgetSpent(D,m),remaining=planned-budgetSpent;
 return monthBar()+'<div class="hero"><div class="label">SPENDABLE BALANCE</div><div class="balance">'+esc(fmt(L.spendable(D)))+'</div><div class="rule"></div><div class="grid2"><div><div class="sub">Safe to spend today</div><div class="mini green">'+esc(fmt(L.daily(D)))+'</div></div><div data-act="page" data-id="Emergency fund"><div class="sub">Emergency fund ›</div><div class="mini">'+esc(fmt(L.emergency(D)))+'</div></div></div></div>'+
 btn('＋  Add expense','newTx','expense','primary large')+'<div class="action2">'+btn('＋ Income','newTx','income','secondary')+btn('⇄ Transfer','newTx','transfer','secondary')+'</div>'+
 section('Monthly overview')+'<div class="grid2">'+metric('Income',L.income(D,m))+metric('Spent',spent)+'</div>'+
 panel(section('Budget',btn('Manage','page','Budget','plain'))+(planned>0?'<strong>'+esc(fmt(budgetSpent)+' of '+fmt(planned))+'</strong>'+progress(budgetSpent,planned)+'<div class="'+(remaining<0?'danger':'positive')+'">'+esc(fmt(remaining)+' remaining')+'</div>':'<p class="muted">Set a budget for each spending category.</p>'+btn('Create budget','newBudget','','secondary')))+
 section('Recent activity',btn('View all','tab','Activity','plain'))+panel(D.tx.length?sorted(D.tx).slice(0,5).map(txRow).join(''):empty('No transactions yet. Add income or your first expense.'))+
 (D.tx.length===0&&D.wallets.every(w=>w.opening===0)?'<div class="note">Start by recording your salary as income, or set the opening balance of your wallet in More → Wallets.</div>':'');
}
function activity(){
 let rows=sorted(L.monthTx(D,m)).filter(t=>({All:true,Expenses:t.kind==='expense',Income:['income','dividend'].includes(t.kind),Transfers:t.kind==='transfer',Investments:['buy','sell'].includes(t.kind),Debt:['borrow','repay','lend','recover'].includes(t.kind)})[filter]&&[t.note,t.category,walletName(t.wallet),String(t.amount/100)].join(' ').toLowerCase().includes(search.toLowerCase()));
 return monthBar()+btn('＋ Add expense','newTx','expense')+'<div class="chipbar">'+['All','Expenses','Income','Transfers','Investments','Debt'].map(x=>btn(x,'filter',x,'chip '+(filter===x?'on':''))).join('')+'</div><input class="search" id="search" placeholder="Search transactions" value="'+esc(search)+'" aria-label="Search transactions">'+panel(rows.length?rows.map(txRow).join(''):empty('No matching transactions.'));
}
function budget(){
 let b=D.budgets.filter(b=>b.month===m),p=L.planned(D,m),s=L.budgetSpent(D,m);
 return monthBar()+'<div class="grid2">'+metric('Planned',p)+metric('Remaining',p-s)+'</div>'+btn('＋ Set category budget','newBudget')+
 b.map(x=>panel('<div class="row between"><strong>'+esc(x.category)+'</strong>'+btn('Edit','editBudget',x.category,'plain')+'</div><div class="muted">'+esc(fmt(L.expenses(D,m,x.category))+' / '+fmt(x.amount))+'</div>'+progress(L.expenses(D,m,x.category),x.amount))).join('')+
 (b.length?'':panel(empty('Set your spending limits for this month.')))+
 (D.budgets.some(x=>x.month===L.shift(m,-1))?btn('Copy missing budgets from previous month','copyBudget','','secondary'):'');
}
function wallets(only=false){
 let w=D.wallets.filter(x=>!only||x.reserved);
 return metric(only?'Protected savings':'Total wallet balance',L.sum(w,x=>L.balance(D,x)))+
 '<div class="action2">'+btn('＋ Wallet','newWallet',only?'reserved':'')+btn('⇄ Transfer','newTx','transfer','secondary')+'</div>'+
 w.map(x=>panel('<div class="row"><div class="stretch"><strong>'+esc(x.name)+'</strong><div class="muted">'+(x.reserved?'Protected from daily spending':'Available wallet')+'</div></div>'+btn('Edit','editWallet',x.id,'plain')+'</div><div class="metric">'+esc(fmt(L.balance(D,x)))+'</div>')).join('')+
 (only?'<div class="note">Move money into your emergency wallet using Transfer. It remains part of your assets, but is excluded from spendable cash.</div>':'');
}
function wealth(){
 let p=L.sum(D.holdings,h=>h.value),capital=L.sum(D.holdings,h=>L.cost(D,h)),pro=L.sum(D.holdings,h=>L.proceeds(D,h));
 let by={};D.holdings.forEach(h=>by[h.type]=(by[h.type]||0)+h.value);
 return '<div class="hero"><div class="label">NET WORTH</div><div class="balance">'+esc(fmt(L.net(D)))+'</div><div class="sub">Cash + investment value + receivables − loans</div></div><div class="grid2">'+metric('Portfolio value',p)+metric('Total gain / loss',p+pro-capital)+'</div>'+btn('＋ Add investment','newHolding')+btn('Savings goals','page','Goals','secondary')+
 (D.holdings.length?section('Asset allocation')+panel(Object.entries(by).map(([k,v])=>'<div class="chart-row"><div class="row between"><span>'+esc(k)+'</span><strong>'+esc(fmt(v))+'</strong></div>'+progress(v,p)+'</div>').join('')):'')+section('Holdings')+
 D.holdings.map(h=>panel('<div class="row"><div class="stretch"><strong>'+esc(h.name)+'</strong><div class="muted">'+esc(h.type+(h.platform?' · '+h.platform:''))+'</div></div>'+btn('Edit','editHolding',h.id,'plain')+'</div><div class="metric">'+esc(fmt(h.value))+'</div><div class="small muted">Capital '+esc(fmt(L.cost(D,h)))+' · Gain/loss '+esc(fmt(h.value+L.proceeds(D,h)-L.cost(D,h)))+'</div><div class="action3">'+btn('Buy','linked','buy:'+h.id,'secondary')+btn('Sell','linked','sell:'+h.id,'secondary')+btn('Income','linked','dividend:'+h.id,'secondary')+'</div><div class="small muted">Update market value manually after trading.</div>')).join('')+
 (D.holdings.length?'':panel(empty('Add investments such as stocks, mutual funds, ETFs, bonds and gold.')));
}
function debts(){
 return '<div class="grid2">'+metric('You owe',L.sum(D.debts.filter(x=>x.borrowed),x=>L.debt(D,x)))+metric('Owed to you',L.sum(D.debts.filter(x=>!x.borrowed),x=>L.debt(D,x)))+'</div>'+btn('＋ Debt or loan','newDebt')+
 D.debts.map(x=>panel('<div class="row between"><strong>'+esc(x.name)+'</strong><span class="tag">'+(x.borrowed?'Borrowed':'Lent')+'</span></div><div class="metric">'+esc(fmt(L.debt(D,x)))+'</div>'+(x.due?'<div class="muted">Due '+esc(x.due)+'</div>':'')+'<div class="action2">'+btn(x.borrowed?'Borrow more':'Lend more','linked',(x.borrowed?'borrow:':'lend:')+x.id,'secondary')+btn(x.borrowed?'Repay':'Receive','linked',(x.borrowed?'repay:':'recover:')+x.id)+'</div>')).join('')+
 (D.debts.length?'':panel(empty('Track what you owe and money friends owe you.')));
}
function goals(){return btn('＋ New goal','newGoal')+'<div class="note">Goals track your progress without moving or double-counting wallet balances.</div>'+D.goals.map(g=>panel('<div class="row between"><strong>'+esc(g.name)+'</strong>'+btn('Edit','editGoal',g.id,'plain')+'</div><div class="metric">'+esc(fmt(g.saved))+'</div><div class="muted">Target '+esc(fmt(g.target))+(g.due?' · '+esc(g.due):'')+'</div>'+progress(g.saved,g.target))).join('')}
function reports(){
 let a=L.income(D,m),s=L.expenses(D,m),by={};L.monthTx(D,m).filter(t=>t.kind==='expense').forEach(t=>by[t.category]=(by[t.category]||0)+t.amount);
 let months=[5,4,3,2,1,0].map(n=>L.shift(m,-n)),max=Math.max(1,...months.map(x=>L.expenses(D,x)));
 return monthBar()+'<div class="grid2">'+metric('Income',a)+metric('Expenses',s)+'</div>'+metric('Income less expenses',a-s)+section('Spending by category')+
 panel(Object.keys(by).length?Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([k,v])=>'<div class="chart-row"><div class="row between"><span>'+esc(k)+'</span><strong>'+esc(fmt(v))+'</strong></div>'+progress(v,s)+'</div>').join(''):empty('No spending for this month.'))+
 section('Six-month spending trend')+panel(months.map(x=>'<div class="chart-row"><div class="row between"><span>'+esc(new Date(x+'-01T12:00:00').toLocaleDateString('en-IN',{month:'short',year:'numeric'}))+'</span><strong>'+esc(fmt(L.expenses(D,x)))+'</strong></div>'+progress(L.expenses(D,x),max)+'</div>').join(''))+btn('↗︎ Export and share','page','Export');
}
function menu(label,icon,act,id,desc=''){return '<button class="menu" data-act="'+esc(act)+'" data-id="'+esc(id)+'"><b>'+esc(icon)+'</b><span>'+esc(label)+(desc?'<small>'+esc(desc)+'</small>':'')+'</span><span class="arrow">›</span></button>'}
function more(){return menu('Wallets','▣','page','Wallets','Cash, bank and payment accounts')+menu('Monthly budgets','◔︎','page','Budget')+menu('Emergency fund','◇︎','page','Emergency fund')+menu('Debt and loans','⇄','page','Debts')+menu('Savings goals','⚑︎','page','Goals')+menu('Export and share','↗︎','page','Export')+menu('Settings','⚙︎','page','Settings')+'<div class="footer">Artha 1.0 beta · Offline by design</div>'}
const field=(label,name,value='',type='text',extra='')=>'<label class="field '+(name==='amount'?'amount':'')+'">'+esc(label)+'<input name="'+esc(name)+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>';
const select=(label,name,options)=>'<label class="field">'+esc(label)+'<select name="'+esc(name)+'">'+options+'</select></label>';
function settings(){return panel(select('Theme','theme',['system','light','dark'].map(t=>opt(t,title(t),D.theme)).join(''))+select('Currency label','currency',['INR','USD','EUR','GBP'].map(c=>opt(c,c,D.currency)).join(''))+'<div class="muted">Changing currency changes the label, not amounts.</div>')+
 panel('<div class="setting"><div><strong>Device screen lock</strong><div class="muted">Authenticate when opening Artha.</div></div><input type="checkbox" id="lock" '+(lock?'checked':'')+'></div>')+
 panel(section('Expense categories')+'<div class="muted">'+esc(D.categories.join(' · '))+'</div>'+btn('＋ Add category','newCategory','','secondary'))+
 btn('Restore JSON backup','restore','','secondary')+'<div class="note">Your data stays on your device. Uninstalling removes your data. Export backups regularly and keep them private.</div>';
}
function exportPage(){return panel(select('Report period','period',opt(m,monthName(),m)+opt('All','All transactions',m))+'<div class="setting"><div><strong>Hide private names and notes</strong><div class="muted">Amounts and categories remain visible.</div></div><input id="hide" type="checkbox" checked></div>')+
 menu('PDF report','▤','export','pdf','Readable financial statement')+menu('Excel workbook','▦','export','xlsx','Transactions, budgets, wallets, portfolio and debt')+menu('CSV transactions','≡','export','csv','Spreadsheet-compatible transactions')+menu('JSON backup','◇︎','export','json','Full data backup for restoring Artha')+
 '<div class="note">Reports use Android share sheet. Backups are unencrypted and include your complete financial data; only share with trusted destinations.</div>'}
function render(){
 document.documentElement.dataset.theme=D.theme;
 let current=page||tab;let t=$('#title');t.classList.toggle('brand',current==='Home');t.innerHTML=current==='Home'?'artha<span>.</span>':esc(current);
 $('#back').style.visibility=page?'visible':'hidden';
 document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',b.dataset.id===tab&&!page));
 const pages={Home:home,Activity:activity,Wealth:wealth,Reports:reports,More:more,Wallets:()=>wallets(false),'Emergency fund':()=>wallets(true),Budget:budget,Debts:debts,Goals:goals,Settings:settings,Export:exportPage};
 el.innerHTML=(readError?'<div class="note danger">Could not read local data. Restore a valid backup from Settings before editing.</div>':'')+(pages[current]||home)();
}
function sheet(name,body,onSave,saveLabel='Save',extra=''){
 clearTimeout(toastTimer);$('#toast').hidden=true;undo=null;
 modal.innerHTML='<div class="sheetwrap"><section class="sheet" role="dialog" aria-modal="true" aria-label="'+esc(name)+'"><div class="handle"></div><div class="modalhead"><h2>'+esc(name)+'</h2><button data-act="close" aria-label="Close">×</button></div><form id="form">'+body+'<div class="err" id="err" role="alert"></div><button type="submit" class="primary">'+esc(saveLabel)+'</button>'+extra+'</form></section></div>';
 modal.hidden=false;let form=$('#form');form.addEventListener('submit',ev=>{ev.preventDefault();try{let data=Object.fromEntries(new FormData(form));if(onSave(data)!==false)closeSheet();}catch(e){$('#err').textContent=e.message;}});
 return form;
}
function closeSheet(){modal.hidden=true;modal.innerHTML='';}
function required(v,label){v=String(v||'').trim();if(!v||v.length>100)throw Error('Enter a valid '+label+'.');return v;}
function amount(v,allowZero=false){let n=L.paise(v|| (allowZero?'0':''));if(n===null||(!allowZero&&n===0))throw Error('Enter a valid '+(allowZero?'':'positive ')+'amount (up to two decimals).');return n;}
function dateCheck(v,optional=false){if(!v&&optional)return '';if(!L.validDate(v))throw Error('Enter a valid date.');return v;}
function txSheet(kind,old=null,ref=''){
 let category=old?.category||D.lastCategory||D.categories[0],wallet=old?.wallet||D.lastWallet;
 if(!D.wallets.some(w=>w.id===wallet))wallet=D.wallets[0].id;
 let target=old?.target||D.wallets.find(w=>w.id!==wallet)?.id||'';
 let html=field('Amount ('+D.currency+')','amount',old?num(old.amount):'','text','inputmode="decimal" autocomplete="off" placeholder="0.00"')+
 (kind==='expense'?'<div class="chipbar">'+[20,50,100,200,500].map(n=>'<button type="button" class="chip" data-act="preset" data-id="'+n+'">'+esc(fmt(n*100))+'</button>').join('')+'</div><input type="hidden" name="category" value="'+esc(category)+'"><div class="label">Category</div><div class="formgrid">'+D.categories.map(c=>'<button type="button" class="chip '+(c===category?'on':'')+'" data-act="category" data-id="'+esc(c)+'">'+esc(c)+'</button>').join('')+'</div>':'')+
 select(kind==='transfer'?'From wallet':'Wallet','wallet',D.wallets.map(w=>opt(w.id,w.name,wallet)).join(''))+
 (kind==='transfer'?select('To wallet','target',D.wallets.map(w=>opt(w.id,w.name,target)).join('')):'')+
 field(kind==='income'?'Source (optional)':'Note (optional)','note',old?.note||'','text','maxlength="200"')+
 '<details '+(old?'open':'')+'><summary class="muted">Date · '+esc(old?.date||L.date())+'</summary>'+field('Transaction date','date',old?.date||L.date(),'date')+'</details>';
 if(['repay','recover'].includes(kind)){let x=D.debts.find(x=>x.id===ref);if(x)html+='<div class="note">Outstanding '+esc(fmt(L.debt(D,x)))+'</div>';}
 let form=sheet((old?'Edit ':'Add ')+title(kind),html,f=>{
   let n=amount(f.amount),date=dateCheck(f.date),c=kind==='expense'?f.category:title(kind);
   if(kind==='transfer'&&f.target===f.wallet)throw Error('Choose different wallets.');
   if(['repay','recover'].includes(kind)){let x=D.debts.find(x=>x.id===ref);if(x&&n>L.debt(D,x)+(old?.amount||0))throw Error('Amount exceeds outstanding debt.')}
   const t={id:old?.id||L.id(),kind,amount:n,date,wallet:f.wallet,target:kind==='transfer'?f.target:'',category:c,note:(f.note||'').trim(),ref,created:old?.created||Date.now()};
   if(!save(d=>{d.tx=[t,...d.tx.filter(x=>x.id!==t.id)];d.lastWallet=t.wallet;if(kind==='expense')d.lastCategory=c;}))return false;
   showToast(old?'Transaction updated':title(kind)+' saved',()=>save(d=>{d.tx=d.tx.filter(x=>x.id!==t.id);if(old)d.tx.push(old);}));
 },old?'Save changes':'Save '+kind,old?'<button type="button" class="primary dangerbtn" data-act="deleteTx" data-id="'+esc(old.id)+'">Delete transaction</button>':'');
 setTimeout(()=>form.querySelector('[name=amount]')?.focus(),50);
}
function budgetSheet(c=''){
 let b=D.budgets.find(x=>x.month===m&&x.category===c);
 sheet('Category budget',select('Category','category',D.categories.map(x=>opt(x,x,c||D.categories[0])).join(''))+field('Budget amount','amount',b?num(b.amount):'','text','inputmode="decimal"'),f=>{
  let n=amount(f.amount,true);return save(d=>{d.budgets=d.budgets.filter(x=>!(x.month===m&&x.category===f.category));d.budgets.push({month:m,category:f.category,amount:n});});
 },'Save budget',b?'<button type="button" class="primary dangerbtn" data-act="deleteBudget" data-id="'+esc(c)+'">Remove budget</button>':'');
}
function walletSheet(w,reserved=false){
 sheet(w?'Edit wallet':'New wallet',field('Wallet name','name',w?.name||'')+field('Opening balance','amount',w?num(w.opening):'','text','inputmode="decimal"')+'<label class="setting"><span>Protect as savings</span><input name="reserved" type="checkbox" '+((w?.reserved??reserved)?'checked':'')+'></label>',f=>{
  let name=required(f.name,'wallet name'),n=amount(f.amount,true);if(D.wallets.some(x=>x.name.toLowerCase()===name.toLowerCase()&&x.id!==w?.id))throw Error('Wallet name must be unique.');
  return save(d=>{let x={id:w?.id||L.id(),name,opening:n,reserved:!!f.reserved};d.wallets=d.wallets.filter(i=>i.id!==x.id).concat(x);});
 });
}
function holdingSheet(h){
 sheet(h?'Update investment':'Add investment',field('Investment name','name',h?.name||'')+select('Asset class','type',assets.map(t=>opt(t,t,h?.type||assets[0])).join(''))+field('Platform / broker (optional)','platform',h?.platform||'')+field('Existing invested capital','opening',h?num(h.opening):'','text','inputmode="decimal"')+field('Current market value','value',h?num(h.value):'','text','inputmode="decimal"')+'<p class="hint">Existing holdings do not change your cash balance. Use Buy to record a new purchase from a wallet.</p>',f=>{
  let x={id:h?.id||L.id(),name:required(f.name,'investment name'),type:f.type,platform:f.platform||'',opening:amount(f.opening,true),value:amount(f.value,true)};
  return save(d=>{d.holdings=d.holdings.filter(i=>i.id!==x.id).concat(x);});
 });
}
function debtSheet(){
 sheet('New debt / loan',field('Person or lender','name')+select('Type','borrowed',opt('yes','I borrowed','yes')+opt('no','I lent','yes'))+field('Existing outstanding amount','opening','','text','inputmode="decimal"')+field('Due date (optional)','due','','date')+'<p class="hint">For a new loan enter zero, then record Borrow or Lend to change the wallet balance.</p>',f=>{let x={id:L.id(),name:required(f.name,'name'),borrowed:f.borrowed==='yes',opening:amount(f.opening,true),due:dateCheck(f.due,true)};return save(d=>d.debts.push(x));});
}
function goalSheet(g){
 sheet(g?'Edit goal':'New savings goal',field('Goal name','name',g?.name||'')+field('Target amount','target',g?num(g.target):'','text','inputmode="decimal"')+field('Saved so far','saved',g?num(g.saved):'','text','inputmode="decimal"')+field('Target date (optional)','due',g?.due||'','date'),f=>{let x={id:g?.id||L.id(),name:required(f.name,'goal name'),target:amount(f.target),saved:amount(f.saved,true),due:dateCheck(f.due,true)};return save(d=>{d.goals=d.goals.filter(i=>i.id!==x.id).concat(x);});});
}
function exportSheets(period,hide){
 const rows=[['Date','Type','Category','Amount ('+D.currency+')','Wallet','Destination','Note'],...sorted(D.tx.filter(t=>period==='All'||t.date.startsWith(period))).map(t=>[t.date,t.kind,t.category,t.amount/100,hide?'':walletName(t.wallet),hide?'':t.target?walletName(t.target):'',hide?'':t.note])];
 return [{name:'Transactions',rows},{name:'Budgets',rows:[['Month','Category','Budget','Spent'],...D.budgets.filter(b=>period==='All'||b.month===period).map(b=>[b.month,b.category,b.amount/100,L.expenses(D,b.month,b.category)/100])]},
 {name:'Wallets',rows:[['Wallet','Balance','Protected'],...D.wallets.map(w=>[hide?'Wallet':w.name,L.balance(D,w)/100,w.reserved?'Yes':'No'])]},
 {name:'Investments',rows:[['Name','Asset class','Platform','Capital','Sale proceeds','Value'],...D.holdings.map(h=>[hide?'Asset':h.name,h.type,hide?'':h.platform,L.cost(D,h)/100,L.proceeds(D,h)/100,h.value/100])]},
 {name:'Debts',rows:[['Name','Type','Outstanding','Due'],...D.debts.map(x=>[hide?'Debt':x.name,x.borrowed?'Borrowed':'Lent',L.debt(D,x)/100,x.due])]},
 {name:'Goals',rows:[['Name','Target','Saved','Due'],...D.goals.map(g=>[hide?'Goal':g.name,g.target/100,g.saved/100,g.due])]}];
}
function exportData(format){
 let period=$('[name=period]')?.value||m,hide=$('#hide')?.checked??true,sheets=exportSheets(period,hide),payload;
 if(format==='json'){if(!confirm('Share a complete unencrypted backup? It contains all financial data.'))return;payload=JSON.stringify(D,null,2);}
 else if(format==='xlsx')payload=JSON.stringify(sheets);
 else if(format==='csv')payload='\uFEFF'+sheets[0].rows.map(r=>r.map(v=>{let s=String(v);if(typeof v==='string'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}).join(',')).join('\r\n');
 else payload=JSON.stringify(['Period: '+period+' · Currency: '+D.currency,'Net worth: '+fmt(L.net(D)),'Spendable: '+fmt(L.spendable(D))+' · Emergency: '+fmt(L.emergency(D)),...sheets.flatMap(s=>['',s.name.toUpperCase(),...s.rows.map(r=>r.join('  |  '))])]);
 if(native)native.share(format,payload,period);else showToast('Sharing is available in the Android app.');
}
window.receiveBackup=raw=>{try{let x=L.validate(JSON.parse(raw));if(save(d=>Object.assign(d,x),true)){showToast('Backup restored');openPage('Settings')}}catch(e){showToast('Invalid backup: '+e.message)}};
window.lockChanged=x=>{lock=x;render();showToast(x?'Screen lock enabled':'Screen lock disabled')};
window.quickAction=x=>{let k={EXPENSE:'expense',INCOME:'income',TRANSFER:'transfer'}[x];if(k)txSheet(k)};
window.handleBack=()=>{if(!modal.hidden){closeSheet();return true}if(page){openPage('');return true}if(tab!=='Home'){tab='Home';render();return true}return false};
document.addEventListener('click',ev=>{
 let b=ev.target.closest('[data-act]');if(!b)return;let act=b.dataset.act,id=b.dataset.id||'';if(b.tagName==='BUTTON'&&b.type==='submit')ev.preventDefault();
 switch(act){
 case 'tab':tab=id;page='';render();window.scrollTo(0,0);break;
 case 'page':openPage(id);break;
 case 'back':window.handleBack();break;
 case 'month':m=L.shift(m,Number(id));render();break;
 case 'newTx':txSheet(id);break;
 case 'linked':{let [kind,ref]=id.split(':');txSheet(kind,null,ref);break;}
 case 'editTx':{let t=D.tx.find(t=>t.id===id);if(t)txSheet(t.kind,t,t.ref);break;}
 case 'close':closeSheet();break;
 case 'preset':$('#form [name=amount]').value=id;break;
 case 'category':$('#form [name=category]').value=id;modal.querySelectorAll('[data-act=category]').forEach(x=>x.classList.toggle('on',x.dataset.id===id));break;
 case 'undo':{let u=undo;undo=null;$('#toast').hidden=true;if(u)u();break;}
 case 'deleteTx':if(confirm('Delete this transaction and reverse its effects?')){let t=D.tx.find(x=>x.id===id);if(save(d=>d.tx=d.tx.filter(x=>x.id!==id))){closeSheet();showToast('Transaction deleted',()=>save(d=>d.tx.push(t)));}}break;
 case 'filter':filter=id;render();break;
 case 'newBudget':budgetSheet();break;
 case 'editBudget':budgetSheet(id);break;
 case 'deleteBudget':if(confirm('Remove this category budget?')){if(save(d=>d.budgets=d.budgets.filter(x=>!(x.month===m&&x.category===id))))closeSheet();}break;
 case 'copyBudget':save(d=>{d.budgets.filter(x=>x.month===L.shift(m,-1)&&!d.budgets.some(b=>b.month===m&&b.category===x.category)).forEach(b=>d.budgets.push({...b,month:m}));});break;
 case 'newWallet':walletSheet(null,id==='reserved');break;
 case 'editWallet':walletSheet(D.wallets.find(w=>w.id===id));break;
 case 'newHolding':holdingSheet();break;
 case 'editHolding':holdingSheet(D.holdings.find(h=>h.id===id));break;
 case 'newDebt':debtSheet();break;
 case 'newGoal':goalSheet();break;
 case 'editGoal':goalSheet(D.goals.find(g=>g.id===id));break;
 case 'newCategory':sheet('Add category',field('Name','name'),f=>{let c=required(f.name,'category name');if(c.length>80||D.categories.some(x=>x.toLowerCase()===c.toLowerCase()))throw Error('Choose a unique category name under 80 characters.');return save(d=>d.categories.push(c));});break;
 case 'export':exportData(id);break;
 case 'restore':if(confirm('Restore a backup? This replaces all current data. Export your current data first.'))native?.restore();break;
 }
});
document.addEventListener('input',e=>{if(e.target.id==='search'){search=e.target.value;let pos=e.target.selectionStart;render();let f=$('#search');f.focus();f.setSelectionRange(pos,pos)}});
document.addEventListener('change',e=>{let t=e.target;if(t.name==='theme')save(d=>d.theme=t.value);if(t.name==='currency')save(d=>d.currency=t.value);if(t.id==='lock'){native?.setLock(t.checked);t.checked=lock;}});
render();
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&modal.hidden)render();});
