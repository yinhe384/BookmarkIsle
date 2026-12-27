const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.TEST_BROWSER});
 try{
 const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:2,locale:'zh-CN'});
 const url=pathToFileURL(path.resolve('书签岛.html')).href;
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(3200);
 const by=(a,id)=>p.locator('[data-a="'+a+'"]'+(id===undefined?'':'[data-id="'+id+'"]')).filter({visible:true}).first();
 const click=(a,id)=>by(a,id).click(), fill=(k,s)=>p.locator('[name="'+k+'"]').fill(s);
 const ok=()=>p.locator('[type=submit]').click(),txt=s=>p.locator(s).first().innerText(),state=()=>p.evaluate(()=>db);
 const load=async(kind,file)=>{await click('transfer');await p.locator('.sheet [data-a="'+kind+'"]').click();await p.locator('#pick').setInputFiles(file);await p.locator('.sheet').waitFor()};
 const save=async(kind,file)=>{await click('transfer');const dl=p.waitForEvent('download');await click(kind);if(kind==='export')await ok();await(await dl).saveAs(file)};
 const shot=async file=>{await p.evaluate(()=>document.querySelector('#toast').textContent='');await p.screenshot({path:file+'.png',animations:'disabled'})};
 await p.goto(url);await shot('首页');
 assert.equal((await state()).items.length,0);
 await load('import','tests/bookmarks.html');console.log(await txt('.sheet'));assert.match(await txt('#summary'),/新增 6 个书签、3 个文件夹，跳过 1/);
 await p.selectOption('[name=mode]','any');assert.match(await txt('#summary'),/新增 5 个书签/);
 await p.selectOption('[name=mode]','folder');await shot('导入');await ok();
 let d=await state();assert.equal(d.items.length,6);
 assert.equal(d.items[0].folder,d.folders[5].id);assert.equal(d.items[0].title,'中文 & <例子> "A"');assert.equal(d.items[2].folder,d.folders[4].id);assert.equal(d.items[5].folder,'');
 await p.reload();await shot('我的书签');await load('import','tests/bookmarks.html');assert.match(await txt('#summary'),/新增 0 个书签、0 个文件夹/);await click('close');
 await save('export','tests/exported.html');await save('backup','tests/backup.json');
 const data=fs.readFileSync('tests/exported.html','utf8');
 assert.equal((data.match(/<DT><A /g)||[]).length,6);
 const parsed=await p.evaluate(text=>parseHTML(text),data);
 assert.equal(parsed.folders.length,3);assert.equal(parsed.items.length,6);
 assert.equal(parsed.items[0].url,d.items[0].url);assert.deepEqual(parsed.items[0].tags,['论文','测试']);
 await click('tools');await shot('工具箱');await click('dupes');assert.equal(await p.locator('.item').count(),1);await click('select');await click('all');await click('delete');await ok();assert.equal(await p.locator('.item').count(),0);
 await click('tools');await click('trash');await click('more');await click('restore');
 await click('home');await click('folders');await click('newFolder');await fill('name','随手记');await ok();
 let f=(await state()).folders.at(-1);await click('folder',f.id);await click('newFolder');await fill('name','专题');await ok();
 let sub=(await state()).folders.at(-1);assert.equal(sub.parent,f.id);await click('folder',sub.id);
 await click('add');await fill('url','example.cn/读书');await fill('title','读书清单');await fill('tags','学习，资料');await fill('note','一条小笔记');await p.check('[name=star]');await ok();
 await click('more');await click('edit');await fill('title','我的阅读清单');await ok();await click('search');await p.fill('#q','小笔记');assert.equal(await p.locator('.item').count(),1);
 await click('select');await click('all');await click('batchTag');await fill('tags','测试');await ok();assert.equal((await state()).items.at(-1).tags.length,3);
 await click('tags');await click('tag','学习');await click('renameTag');await fill('tag','积累');await ok();assert.equal((await state()).items.at(-1).tags[0],'积累');
 await click('home');await click('tab','starred');await click('more');await click('move');await p.selectOption('[name=folder]',f.id);await ok();assert.equal((await state()).items.at(-1).folder,f.id);
 await click('folders');await click('folderMenu',f.id);await click('removeFolder');await ok();assert.equal((await state()).items.at(-1).folder,'');assert.equal((await state()).folders.at(-1).parent,'');
 await load('recover','tests/backup.json');await ok();assert.deepEqual(await state(),d);
 await click('layout');await click('sort');await click('sortBy','title');
 for(const width of [320,360,393,412,768,1024,1366]){
   await p.setViewportSize({width,height:812});
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);
   if(width===1366){await click('layout');await shot('电脑版');await p.fill('#desktopSearch','GitHub');assert.equal(await p.locator('.item').count(),1)}
 }
 const t=await browser.newPage({viewport:{width:375,height:812}});t.on('pageerror',e=>errors.push(e.message));
 await t.addInitScript(()=>{window.Isle={readLibrary:()=>localStorage.lib||'',writeLibrary:s=>{localStorage.lib=s;return true},ready(){},save(name,text){window.file=text},pick(){}}});
 await t.goto(url);await t.evaluate(()=>shared('看看 https://example.com/a?b=1','分享测试'));await t.click('[type=submit]');await t.reload();assert.equal(await t.evaluate(()=>db.items[0].title),'分享测试');
 await t.evaluate(()=>exportBooks());await t.click('[type=submit]');assert.match(await t.evaluate(()=>window.file),/分享测试/);
 const stress=await t.evaluate(()=>{const list=parseHTML('<DL>'+Array.from({length:5000},(_,i)=>'<DT><A HREF="https://example.com/'+i+'">'+i+'</A>').join('')+'</DL>');return merged(fresh(),list).items.length});
 assert.equal(stress,5000);assert.deepEqual(errors,[]);console.log('OK: import, merge, export, backup, restore, folders, share bridge, tags, batch, duplicates, trash, 5000 links');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
