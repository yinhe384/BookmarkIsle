const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.TEST_BROWSER});
 try{
 const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:2,locale:'zh-CN'});
 const url=pathToFileURL(path.resolve('书签岛.html')).href;
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(3000);
 const tap=(a,id)=>p.locator('[data-a="'+a+'"]'+(id===undefined?'':'[data-id="'+id+'"]')).filter({visible:true}).first().tap();
 const rows=p.locator('.item'),opened=p.locator('.revealed');
 const session=await p.context().newCDPSession(p);
 async function swipe(i=0,dx=-75,dy=0,cancel=false){
   const el=rows.nth(i);
   await el.scrollIntoViewIfNeeded();
   const box=await el.boundingBox();
   const x=box.x+box.width*(dx<0?.72:.2),y=box.y+box.height*.5;
   const send=(type,points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points});
   await send('touchStart',[{x,y}]);
   for(let n=1;n<=6;n++)await send('touchMove',[{x:x+dx*n/6,y:y+dy*n/6}]);
   await send(cancel?'touchCancel':'touchEnd',[]);
   await p.waitForTimeout(220)
 }
 const count=async n=>assert.equal(await opened.count(),n);
 const state=()=>p.evaluate(()=>JSON.stringify(db));
 const dismiss=()=>p.evaluate(()=>document.querySelector('#toast').textContent='');
 async function checkRow(i=0){
   const before=await state(),id=await rows.nth(i).locator('.info').getAttribute('data-id');
   await swipe(i);await count(1);assert.equal(await state(),before);
   await tap('swipeDelete',id);
   const b=JSON.parse(await state()).items.find(b=>b.id===id);
   assert(b.deleted>0);await count(0);await tap('undoSwipe');assert.equal(await state(),before);
   await dismiss()
 }
 await p.goto(url);
 assert.equal(await p.locator('[data-id=sites]').count(),0);
 assert(!(await p.locator('body').innerText()).includes('精选网站'));
 assert.equal(await rows.count(),0);
 const data=JSON.parse(fs.readFileSync('tests/backup.json','utf8'));
 data.items[0].star=true;
 await p.evaluate(d=>localStorage.setItem('bookmark-isle-v1',JSON.stringify(d)),data);
 await p.reload();await p.evaluate(()=>{window.opens=0;window.open=()=>{window.opens++}});
 assert.deepEqual(JSON.parse(await state()),data);
 await swipe(0,-16);await count(0);await swipe(0,-82,3,true);await count(0);
 await swipe();await count(1);await p.screenshot({path:'左滑删除.png'});
 await swipe(0,80);await count(0);
 await swipe(0);await swipe(1);await count(1);assert.equal(await rows.nth(1).locator('.swipeDelete').isVisible(),true);
 await rows.first().locator('.info').tap();await count(0);assert.equal(await p.evaluate(()=>window.opens),0);
 await swipe();await p.keyboard.press('Escape');await count(0);
 await checkRow();await tap('tab','starred');await checkRow();
 await tap('tab','recent');await tap('layout');await checkRow();await tap('layout');
 await tap('folders');await tap('folder',data.folders[4].id);await checkRow();
 await tap('folders');await tap('loose');await checkRow();
 await tap('tags');await tap('tag','论文');await checkRow();
 await tap('search');await p.fill('#q','GitHub');await checkRow();
 await tap('tools');await tap('dupes');await checkRow();
 await tap('home');await tap('select');await swipe();await count(0);await tap('cancelSelect');
 await swipe(0,-12,-120);await count(0);assert(await p.evaluate(()=>scrollY>0),'vertical scrolling blocked');
 await p.evaluate(()=>window.scrollTo(0,0));await p.waitForTimeout(250);
 assert.equal(await p.evaluate(()=>window.opens),0);assert.deepEqual(JSON.parse(await state()),data);
 await rows.first().locator('.info').tap();assert.equal(await p.evaluate(()=>window.opens),1);
 await swipe();await tap('swipeDelete');await p.reload();assert.equal(await rows.count(),data.items.length-1);
 await tap('tools');await tap('trash');assert.equal(await p.locator('.swipeable').count(),0);
 await tap('more');await tap('restore');assert.deepEqual(JSON.parse(await state()),data);
 assert.deepEqual(errors,[]);console.log('PASS: no recommendations, migration, short swipe/cancel, right swipe, single reveal, ordinary tap, vertical scroll, grid + list, star, folder, unfiled, tags, search, duplicates, multi-select protection, delete, undo and persisted trash restore')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
