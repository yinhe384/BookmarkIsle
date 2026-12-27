const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.TEST_BROWSER});
 try{
  const config={viewport:{width:393,height:852},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'zh-CN',reducedMotion:'reduce'};
  const url=pathToFileURL(path.resolve('书签岛.html')).href;
  const p=await browser.newPage(config),errors=[];
  p.on('pageerror',err=>errors.push(err.message));p.setDefaultTimeout(4000);
  const click=(a,id)=>p.locator('[data-a="'+a+'"]'+(id?'[data-id="'+id+'"]':'')).filter({visible:true}).first().click();
  const save=()=>p.click('[type=submit]'),shot=async(name)=>{await p.evaluate(()=>document.querySelector('#toast').textContent='');await p.screenshot({path:name+'.png',animations:'disabled'})};
  await p.goto(url);
  await p.evaluate(data=>localStorage.setItem('bookmark-isle-v1',data),fs.readFileSync('tests/backup.json','utf8'));
  await p.reload();
  const lib=await p.evaluate(()=>JSON.stringify(db));
  const photoSet=()=>p.evaluate(()=>document.body.classList.contains('photo')&&getComputedStyle(document.querySelector('.hero')).backgroundImage.includes('data:image/jpeg'));
  const dark=()=>p.evaluate(()=>document.body.classList.contains('dark'));
  assert(!await photoSet());await shot('我的书签');
  await click('appearance');await shot('外观设置');await click('setMode','night');assert(await dark());await click('close');assert(!await dark());
  await click('appearance');await click('photoPick');await p.setInputFiles('#chooseCover','app/src/main/res/drawable/isle.png');
  await p.waitForSelector('[data-range=position]');assert(await photoSet());
  await p.fill('[data-range=position]','26');await p.fill('[data-range=shade]','38');
  await click('setMode','night');await save();await p.reload();
  assert(await photoSet());assert(await dark());assert.equal(await p.evaluate(()=>appearance.position),26);
  assert.equal(await p.evaluate(()=>appearance.shade),38);
  const first=await p.evaluate(()=>appearance.photo);
  for(const next of ['folders','tags','tools','home']){
    await click(next);assert(await photoSet());assert.equal(await p.locator('.hero').count(),1);
  }
  await click('appearance');await p.setInputFiles('#chooseCover','首页.png');
  await p.waitForFunction(old=>draft.photo!==old,first);
  await save();await p.reload();assert.notEqual(await p.evaluate(()=>appearance.photo),first);
  await click('appearance');await click('removePhoto');assert(!await photoSet());await click('close');assert(await photoSet());
  await click('appearance');await click('removePhoto');await save();await p.reload();assert(!await photoSet());assert(await dark());
  await shot('深色收藏');await click('folders');await shot('深色文件夹');await click('folder');await shot('深色子页');await click('back');
  await click('appearance');await click('setMode','auto');await save();await p.emulateMedia({colorScheme:'dark'});await p.waitForFunction(()=>document.body.classList.contains('dark'));
  await p.emulateMedia({colorScheme:'light'});await p.waitForFunction(()=>!document.body.classList.contains('dark'));
  await shot('文件夹');await click('folder');await shot('子文件夹');await click('tags');await shot('标签');await click('tools');await shot('工具箱');
  assert.equal(await p.evaluate(()=>JSON.stringify(db)),lib);
  for(const w of [320,393,620,940,1366]){
   await p.setViewportSize({width:w,height:812});
   for(const tab of ['home','folders','tags','tools','appearance']){
    await click(tab);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+tab+' '+w);
   }
   await click('close')
  }
  await click('home');await shot('电脑版');
  const t=await browser.newPage(config);
  t.on('pageerror',err=>errors.push(err.message));
  await t.addInitScript(()=>{
   window.Isle={
    readLibrary:()=>localStorage.lib||'',writeLibrary:s=>{localStorage.lib=s;return true},ready(){},
    appearance:()=>localStorage.look||'',setAppearance:s=>{localStorage.look=s;return true},
    night:()=>false,bars:d=>window.isNight=d,
    palette:()=>JSON.stringify({bg:'#f5faf5',paper:'#ffffff',ink:'#171e19',muted:'#48554b',line:'#dce8df',accent:'#136b52',onAccent:'#ffffff',tint:'#b4f2d4',onTint:'#003828',secondary:'#daebe2',onSecondary:'#183929',tertiary:'#cde9ff',onTertiary:'#0a1e2d'}),
    pickPhoto:()=>window.previewPhoto(window.testImage)
   }
  });
  await t.goto(url);await t.evaluate(([data,img])=>{localStorage.lib=data;window.testImage=img},[lib,first]);
  await t.reload();await t.evaluate(img=>window.testImage=img,first);
  assert.equal(await t.evaluate(()=>getComputedStyle(document.querySelector('.hero')).backgroundColor),'rgb(180, 242, 212)');
  await t.screenshot({path:'莫奈模拟.png'});
  await t.click('[data-a=appearance]');await t.click('[data-a=photoPick]');await t.click('[type=submit]');await t.reload();
  assert.equal(await t.evaluate(()=>appearance.photo),first);assert.equal(await t.evaluate(()=>JSON.stringify(db)),lib);
  assert.deepEqual(errors,[]);console.log('PASS cover pick/replace/position/shade/cancel/remove, modes, simulated system palette, native bridge persistence, 5 widths, library unchanged')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
