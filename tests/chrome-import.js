// Independent import test: isolated copy of the Chrome runtime and new temporary profile.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{chromium}=require('playwright');
const exe=process.env.TEST_BROWSER,source=path.dirname(exe);
const version=fs.readdirSync(source).filter(n=>/^\d+\.\d+\.\d+\.\d+$/.test(n)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true})).pop();
const root=fs.mkdtempSync(path.join(os.tmpdir(),'isle-chrome-check-')),bin=path.join(root,'Application'),profile=path.join(root,'Profile');
console.log(root);
(async()=>{
 fs.mkdirSync(path.join(bin,version),{recursive:true});
 fs.copyFileSync(exe,path.join(bin,'chrome.exe'));
 for(const file of fs.readdirSync(path.join(source,version),{withFileTypes:true})){
  if(file.isFile()||file.name==='Locales')fs.cpSync(path.join(source,version,file.name),path.join(bin,version,file.name),{recursive:true});
 }
 fs.writeFileSync(path.join(bin,'initial_preferences'), JSON.stringify({homepage:"https://isle.example.org/",distribution:{skip_first_run_ui:true,import_bookmarks_from_file:path.resolve('tests/exported.html'),do_not_create_desktop_shortcut:true,do_not_create_quick_launch_shortcut:true,do_not_create_taskbar_shortcut:true,make_chrome_default:false,suppress_first_run_default_browser_prompt:true,import_history:false,import_search_engine:false}}));
 const ctx=await chromium.launchPersistentContext(profile,{headless:true,executablePath:path.join(bin,'chrome.exe'),ignoreDefaultArgs:['--no-first-run'],args:['--force-first-run','--disable-background-networking','--disable-sync','--no-default-browser-check','--disable-component-update','--disable-default-apps'],timeout:12000});
 try{
  const file=path.join(profile,'Default','Bookmarks');
  for(let n=0;n<18&&!fs.existsSync(file);n++)await new Promise(r=>setTimeout(r,500));
 }finally{await ctx.close()}
 console.log('prefs loaded',fs.readFileSync(path.join(profile,'Default','Preferences'),'utf8').includes('isle.example.org')); const result=JSON.parse(fs.readFileSync(path.join(profile,'Default','Bookmarks'),'utf8'));
 const entries=[];
 function visit(n,path=[]){if(n.type==='url')entries.push([path,n.name,n.url]);else for(const child of n.children||[])visit(child,[...path,n.name])}
 for(const root of Object.values(result.roots))visit(root);
 console.log(JSON.stringify(entries));
 if(entries.length!==6||!entries.some(([p,n,u])=>p.includes('论文 & 资料')&&n==='中文 & <例子> "A"'&&u==='https://example.org/find?a=1&b=2#part'))throw Error('Chrome bookmark check failed');
 console.log('Chrome native importer verified');
})().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>{
 const temp=fs.realpathSync(os.tmpdir()),check=fs.realpathSync(root);
 if(path.dirname(check)===temp&&/^isle-chrome-check-[a-zA-Z0-9]{6}$/.test(path.basename(check)))fs.rmSync(check,{recursive:true,maxRetries:3});
})

