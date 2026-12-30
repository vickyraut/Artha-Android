// Generate portfolio screenshots from entirely synthetic records, not a real backup.
// Run from project root: node tests/capture-demo.js
const {chromium}=require('playwright');
const L=require('../app/src/main/assets/ledger.js');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const d=L.initial();
const t=(id,kind,amount,category,note,date,wallet='bank',target='',ref='')=>({id,kind,amount,category,note,date,wallet,target,ref,created:Date.parse(date+'T12:00:00Z')});
d.wallets[0].opening=200000; d.wallets[1].opening=350000;
d.tx=[
t('demo-1','income',2000000,'Salary','Monthly income','2027-04-01'),
t('demo-2','expense',400000,'Rent','Apartment rent','2027-04-01'),
t('demo-3','transfer',600000,'Transfer','Emergency savings','2027-04-01','bank','emergency'),
t('demo-4','expense',95000,'Food','Weekly groceries','2027-04-05'),
t('demo-5','expense',6000,'Travel','Metro tickets','2027-04-09'),
t('demo-6','expense',4500,'Food','Breakfast','2027-04-10','cash'),
t('demo-7','expense',16000,'Food','Lunch','2027-04-10','cash'),
t('demo-8','expense',25000,'Bills','Mobile recharge','2027-04-08'),
t('demo-9','expense',120000,'Food','March groceries','2027-03-16'),
t('demo-10','expense',34000,'Travel','February travel','2027-02-08')
];
d.budgets=[{month:'2027-04',category:'Food',amount:800000},{month:'2027-04',category:'Travel',amount:200000},{month:'2027-04',category:'Bills',amount:100000}];
d.holdings=[{id:'fund',name:'Index fund',opening:400000,value:425000,type:'Mutual fund',platform:'Manual entry'},{id:'gold',name:'Gold ETF',opening:200000,value:206000,type:'Gold',platform:'Manual entry'}];
d.goals=[{id:'goal',name:'New laptop',target:5000000,saved:1200000,due:'2027-12-01'}];
L.validate(d);
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--disable-dev-shm-usage','--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 await page.addInitScript(seed=>{
   const OriginalDate=Date,fixed=OriginalDate.parse('2027-04-10T12:00:00');
   window.Date=class extends OriginalDate { constructor(...a){ super(...(a.length?a:[fixed])); } static now(){return fixed;} };
   window.ArthaNative={load:()=>JSON.stringify(seed),save:()=>true,isLocked:()=>false,setLock:()=>{},share:()=>{},restore:()=>{}};
 },d);
 await page.goto(pathToFileURL(path.resolve(__dirname,'../app/src/main/assets/index.html')).href);
 const out=path.resolve(__dirname,'../docs/screenshots');fs.mkdirSync(out,{recursive:true});
 await page.screenshot({path:path.join(out,'home.png')});
 await page.getByRole('button',{name:'＋  Add expense',exact:false}).click();
 await page.locator('[name=amount]').fill('60');
 await page.locator('[name=note]').fill('Coffee');
 await page.screenshot({path:path.join(out,'quick-expense.png')});
 await page.getByRole('button',{name:'Close',exact:true}).click();
 await page.locator('#nav button[data-id=Wealth]').click();await page.screenshot({path:path.join(out,'wealth.png')});
 await page.locator('#nav button[data-id=Reports]').click();await page.screenshot({path:path.join(out,'reports.png')});
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
