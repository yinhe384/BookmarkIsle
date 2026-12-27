const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.TEST_BROWSER});
 try{
  const p=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'zh-CN'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(3500);
  await p.goto(pathToFileURL(path.resolve('书签岛.html')).href);
  const tap=a=>p.locator('[data-a="'+a+'"]').filter({visible:true}).first().tap();
  const shelf=p.locator('#folderShelf');
  assert.equal(await shelf.locator('.tile').count(),4);assert.equal(await p.locator('.folderPager').count(),0);
  const before=await p.evaluate(()=>{
   const d=fresh();
   for(const [i,name] of ['论文资料','编程开发','旅行计划','影音娱乐','稍后阅读'].entries())d.folders.push(folder(name,'',(i+1)%6));
   d.folders.push(folder('参考文献',d.folders[4].id,1),folder('前端',d.folders[5].id,2));
   for(const [i,title] of ['GitHub','Figma','知乎','MDN Web Docs','豆瓣','少数派','维基百科','旅行攻略','阅读清单','学术搜索','浏览器文档'].entries()){
    const domain=['github.com','figma.com','zhihu.com','developer.mozilla.org','douban.com','sspai.com','zh.wikipedia.org'][i]||'example.org/'+i;
    d.items.push({id:uid(),title,url:'https://'+domain+'/',folder:d.folders[i].id,deleted:0,created:1700000000000-i,star:false,tags:[],note:''})
   }
   localStorage.setItem(storageKey,JSON.stringify(d));return d
  });
  await p.reload();assert.equal(await shelf.locator('.tile').count(),11);
  const c=await p.context().newCDPSession(p);
  async function swipe(dx,dy=0){
   const rect=await shelf.boundingBox();
   const x=rect.x+rect.width*(dx<0?.86:.14),y=rect.y+rect.height*.5;
   const send=(type,points)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:points});
   await send('touchStart',[{x,y}]);
   for(let i=1;i<=9;i++)await send('touchMove',[{x:x+dx*i/9,y:y+dy*i/9}]);
   await send('touchEnd',[]);
  }
  const onPage=async n=>{
    await p.waitForFunction(n=>{const el=document.getElementById('folderShelf');return el&&Math.abs(el.scrollLeft-el.clientWidth*(n-1))<1.5&&document.getElementById('folderPage').textContent===n+' / 3'},n);
    await p.waitForTimeout(120);assert.equal(await p.evaluate(()=>page),'home')
  };
  await onPage(1);await swipe(-236);await onPage(2);
  await p.screenshot({path:'文件夹翻页.png'});
  await swipe(-235);await onPage(3);
  await p.screenshot({path:'子文件夹直达.png'});
  assert(await p.locator('[data-a=nextFolders]').isDisabled());
  const child=before.folders[9];
  await p.locator('.tile[data-id="'+child.id+'"]').tap();
  await p.waitForFunction(id=>page==='folder'&&arg===id,child.id);
  await tap('back');await onPage(3);
  await swipe(220);await onPage(2);await tap('tab');await onPage(2);
  await tap('prevFolders');await onPage(1);await tap('nextFolders');await onPage(2);
  await tap('folders');assert.equal(await p.evaluate(()=>page),'folders');
  await tap('home');await onPage(2);
  await swipe(-3,-166);await p.waitForFunction(()=>scrollY>0);await onPage(2);
  await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(350);
  for(const width of [320,412,730,1024,1366]){
   await p.setViewportSize({width,height:800});await onPage(2);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'viewport '+width);
  }
  await p.locator('.foldergrid').nth(1).locator('.tile').first().focus();
  await p.keyboard.press('ArrowRight');await onPage(3);
  assert.deepEqual(await p.evaluate(()=>db),before);
  await p.evaluate(()=>{db={...fresh(),folders:[]};render()});
  assert.equal(await shelf.count(),0);assert.equal(await p.locator('[data-a=newFolder]').count(),1);
  assert.deepEqual(errors,[]);console.log('PASS: swipe left/right, 11 folders, page links, subfolders, back, tabs, vertical scroll, 5 widths, keyboard, 0/4 folders, no data changes')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
