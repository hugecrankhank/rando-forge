// ALTTP USA, unheadered LoROM offsets. All dictionary strings come from the user's cartridge.
const Dialogue = (() => {
  const hash = '66871d66be19ad2c34c927d6b14cd8eb6fc3181965b6e517cb361f7316009cfb';
  const banks = [[0xe0000,0xe7f29,0x80,359],[0x75f40,0x76e21,0xff,38]];
  const glyph = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!?-.,…>()',
    ...'Ankh Waves Snake LinkL LinkR'.split(' ').map(x=>'['+x+']'), '"','↑','↓','←','→',"'",
    ...'1HeartL 1HeartR 2HeartL 3HeartL 3HeartR 4HeartL 4HeartR'.split(' ').map(x=>'['+x+']'),
    ' ','<','[A]','[B]','[X]','[Y]'];
  const commands = 'Picture Choice Item Name Window Number Position ScrollSpeed Selection Reserved Choice3 Choice2 Scroll Row1 Row2 Row3 Color Wait Sound Speed Mark Mark2 Clear Key'.split(' ');
  const hex = bytes => Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
  const check = (ok,msg) => { if (!ok) throw Error(msg); };
  const tags = s => s.match(/\[[^\]]*\]/g) || [];
  function plain(s) {
    return s.replace(/\[([^\]]+)\]/g,(t,c)=> {
      if (/^(Row[123]|Scroll)$/.test(c)) return '\n';
      return glyph.includes(t)||/^(Name|Number \d+|Item)$/.test(c) ? t : '';
    }).replace(/^\n+|\n+$/g,'');
  }
  async function open(input) {
    const source = new Uint8Array(input).slice(), header = source.length-1048576;
    check(header===0||header===512,'Select a 1 MB ALTTP USA ROM, with or without a 512-byte copier header.');
    const rom = source.subarray(header);
    check(hex(new Uint8Array(await crypto.subtle.digest('SHA-256',rom)))===hash,
      'Unsupported ROM. Use an unmodified USA copy. Load saved JSON separately.');
    const ptr = Array.from({length:98},(_,i)=>0x68000+rom[0x74703+i*2]+256*rom[0x74704+i*2]);
    const dict = ptr.slice(1).map((end,i)=>Array.from(rom.slice(ptr[i],end),v=>glyph[v]).join(''));
    function read(data) {
      const rows=[];
      banks.forEach(([start,end,marker,count],bank)=>{
        let p=start;
        for(let i=0;i<count;i++){
          const offset=p;
          let tagged='';
          while(p<end && data[p]!==127){
            const b=data[p++];
            if(b>=136) tagged+=dict[b-136];
            else if(b<103) tagged+=glyph[b];
            else {
              check(b<127,'Unexpected command');
              const arg=(b>=107&&b<=110)||(b>=119&&b<=122);
              tagged+='['+commands[b-103]+(arg?' '+data[p++]:'')+']';
            }
          }
          check(data[p++]===127,'Missing message terminator');
          rows.push({id:rows.length,bank,offset:'0x'+offset.toString(16),tagged,text:plain(tagged),hex:hex(data.slice(offset,p))});
        }
        check(p<=end && data[p]===marker,'Invalid bank boundary');
      });
      return rows;
    }
    const rows=read(rom);
    // Minimize each literal run by testing all dictionary matches at each position.
    const words=dict.map((s,i)=>[s,136+i]).sort((a,b)=>b[0].length-a[0].length);
    function literals(s,bytes){
      const cost=[0], next=[];
      cost[s.length]=0;
      for(let i=s.length-1;i>=0;i--){
        const code=glyph.indexOf(s[i]);
        check(code>=0,'Unsupported character '+JSON.stringify(s[i])+'. Preserve the existing line codes.');
        cost[i]=1+cost[i+1]; next[i]=[code,i+1];
        for(const [word,value] of words){
          const j=i+word.length;
          if(1+cost[j]<cost[i]&&s.startsWith(word,i)){
            cost[i]=1+cost[j]; next[i]=[value,j];
          }
        }
      }
      for(let i=0;i<s.length;i=next[i][1]) bytes.push(next[i][0]);
    }
    function encode(row,s,compact=false) {
      check(typeof s==='string' && s.length<=4096,'Message is missing or too long');
      if(s===row.tagged && (!compact||row.id<=12)) return rom.slice(Number(row.offset),Number(row.offset)+row.hex.length/2);
      check(row.id!==0 && ![1,2,6,7,8,9,10,11,12].includes(row.id),'Reserved menu record');
      check(JSON.stringify(tags(s))===JSON.stringify(tags(row.tagged)),'Keep all bracketed codes in their original order.');
      const widths=t=>plain(t).split('\n').map(l=>l.replace(/\[Name\]/g,'XXXXXX').replace(/\[Number \d+\]/g,'XXX').replace(/\[.*?\]/g,'X').length);
      const old=widths(row.tagged);
      widths(s).forEach((n,i)=>check(n<=Math.max(30,old[i]||0),'Shorten line '+(i+1)+' to '+Math.max(30,old[i]||0)+' characters.'));
      const bytes=[];
      for(let i=0;i<s.length;){
        if(s[i]==='['){
          const j=s.indexOf(']',i);
          check(j>i,'Incomplete code');
          const t=s.slice(i,j+1), [name,arg]=t.slice(1,-1).split(' ');
          if(glyph.includes(t)) bytes.push(glyph.indexOf(t));
          else {
            check(commands.includes(name),'Unknown code');
            bytes.push(103+commands.indexOf(name));
            if(arg!==undefined) bytes.push(Number(arg));
          }
          i=j+1;
        }else{
          const j=s.indexOf('[',i);
          const end=j<0?s.length:j;
          literals(s.slice(i,end),bytes);
          i=end;
        }
      }
      return Uint8Array.from([...bytes,127]);
    }
    const packed=new Map();
    function build(edits=new Map()){
      const output=source.slice(), data=output.subarray(header),free=[];
      for(const id of edits.keys()) check(!!rows[id]&&Number.isInteger(id),'Invalid message ID');
      banks.forEach(([start,end,marker],bank)=>{
        let p=start;
        const group=rows.filter(r=>r.bank===bank);
        let chunks=group.map(row=>{
          try { return encode(row,edits.has(row.id)?edits.get(row.id):row.tagged); }
          catch(e){throw Error('#'+row.id+' · '+e.message);}
        });
        const excess=()=>chunks.reduce((n,r)=>n+r.length,start-end);
        if(excess()>0){
          chunks=group.map((r,i)=>{
            if(edits.has(r.id)) return chunks[i];
            if(!packed.has(r.id)) packed.set(r.id,encode(r,r.tagged,true));
            const small=packed.get(r.id);
            return small.length<chunks[i].length?small:chunks[i];
          });
        }
        check(excess()<=0,'Bank '+(bank+1)+' exceeds its limit by '+excess()+' bytes. Shorten text in this bank.');
        for(const raw of chunks){data.set(raw,p);p+=raw.length;}
        free.push(end-p);
        data.fill(255,p,end+1);data[p]=marker;
      });
      const sum=data.reduce((a,b)=>a+b,0)&65535;
      data.set([255-(sum&255),255-(sum>>8),sum&255,sum>>8],0x7fdc);
      const messages=read(data);
      for(const r of messages) check(r.tagged===(edits.get(r.id)??rows[r.id].tagged),'Readback failed at '+r.id);
      return {output,free,project:{rom_sha256:hash,header_bytes_removed:header,messages}};
    }
    function restore(project){
      check((project.rom_sha256===hash||(!project.rom_sha256&&project.rom_md5==='608c22b8ff930c62dc2de54bcd6eba72')) &&
        Array.isArray(project.messages)&&project.messages.length===rows.length,'Expected a complete ALTTP USA message JSON.');
      const edits=new Map();
      project.messages.forEach((r,i)=>{
        check(r.id===i,'Missing or reordered ID '+i);
        if(r.tagged!==rows[i].tagged) edits.set(i,r.tagged);
      });
      build(edits);
      return edits;
    }
    return {rows,build,restore,encode,header};
  }
  return {open,plain};
})();
if(typeof module!=='undefined') module.exports=Dialogue;
