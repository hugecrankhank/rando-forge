// Run with node test-dialogue-browser.cjs [path to original USA .smc/.sfc].
// Without a ROM use synthetic data, with the fixture digest only in the temp page.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createHash}=require('node:crypto'),{execFileSync}=require('node:child_process');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'forge-dialogue-'));
try{
 let js=fs.readFileSync(path.join(__dirname,'dialogue.js'),'utf8');
 const html=fs.readFileSync(path.join(__dirname,'dialogue.html'),'utf8');
 const rom=process.argv[2]?fs.readFileSync(process.argv[2]):Buffer.alloc(1048576,255);
 if(!process.argv[2]){
   for(let i=0;i<98;i++)rom.writeUInt16LE(0xc7c7+i,0x74703+2*i);
   rom.fill(0,0x747c7,0x74828);
   rom.fill(127,0xe0000,0xe0000+359);
   rom.set([106,89,0,117,1,118,2],0xe0000+13);
   rom.fill(127,0xe0000+20,0xe0000+366);
   rom[0xe0000+366]=128;
   rom.fill(127,0x75f40,0x75f40+38);
   js=js.replace(/const hash = '[a-f0-9]{64}'/,"const hash = '"+createHash('sha256').update(rom).digest('hex')+"'");
 }
 const test=async function(encoded){
   const check=(v,msg)=>{if(!v)throw Error(msg)};
   const input=async(id,f)=>{
     const dt=new DataTransfer();dt.items.add(f);el(id).files=dt.files;await el(id).onchange();
   };
   await input('rom',new File([Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))],'test.smc'));
   check(el('list').childElementCount===397,el('status').textContent);
   el('find').value='#013';el('find').dispatchEvent(new Event('input'));
   check(el('list').childElementCount===1,'find');
   el('list').firstChild.click();
   const draft=v=>{el('draft').value=v;el('draft').dispatchEvent(new Event('input'));};
   const old=el('draft').value;
   draft('bad');check(el('apply').disabled,'code loss');el('reset').click();
   check(el('draft').value===old,'reset');
   const next=old.includes('house')?old.replace('house','home'):old.replace(' C',' D').replace(']C',']D');
   check(next!==old,'change');draft(next);el('apply').click();
   check(el('preview').textContent===Dialogue.plain(next)&&edits.size===1,'preview');
   const files={};
   HTMLAnchorElement.prototype.click=function(){files[this.download.split('.').pop()]=this.href};
   for(const id of ['save','txt','copy'])el(id).click();
   const get=async ext=>(await fetch(files[ext])).blob();
   const json=await get('json');
   check((await (await get('txt')).text()).includes(Dialogue.plain(next)),'txt');
   check((await get(game.header?'smc':'sfc')).size===1048576+game.header,'copy');
   el('reset').click();check(!edits.size,'restore');
   window.confirm=()=>true;await input('json',new File([json],'saved.json'));
   check(el('draft').value===next,'reload');
   check(document.body.scrollWidth<=innerWidth,'overflow');
   document.body.textContent='FORGE_OK';
 };
 const file=path.join(temp,'check.html');
 fs.writeFileSync(file,html.replace('<script src="dialogue.js"></script>',()=>'<script>'+js+'</script>').replace('</body>','').replace('</html>',()=>'<script>('+test+')("'+rom.toString('base64')+'").catch(e=>document.body.textContent="Failure "+e.message)</script></html>'),{mode:0o600});
 for(const size of ['1280,900','380,800']){
   const output=execFileSync(process.env.CHROME||'google-chrome',['--headless','--disable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+temp+'/profile','--window-size='+size,'--virtual-time-budget=10000','--dump-dom',require('node:url').pathToFileURL(file).href],{encoding:'utf8',maxBuffer:8000000,timeout:45000});
   if(!output.includes('<body>FORGE_OK</body>'))throw Error('Browser checks incomplete '+output.match(/<body>Failure [^<]{0,160}/)?.[0]);
   console.log('PASS',size,process.argv[2]?'local cartridge':'synthetic');
 }
}finally{fs.rmSync(temp,{recursive:true,force:true})}
