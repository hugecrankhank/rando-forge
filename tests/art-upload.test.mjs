import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {onRequestPost} from '../functions/art-upload/submit.js';
import {prefix} from '../art-upload/catalog.js';

const manifestKey = prefix + 'manifest.json';
const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==', 'base64');
function memoryBucket() {
  const objects = new Map();
  let version = 0;
  return {get:async k=>objects.get(k), head:async k=>objects.get(k),
    async put(k, value, opts={}) {
      const prev = objects.get(k), cond = opts.onlyIf;
      if ((cond?.etagMatches && cond.etagMatches !== prev?.etag) || (cond instanceof Headers && prev)) return null;
      const buffer = Buffer.from(value);
      const obj = {version: ++version, etag:createHash('md5').update(buffer).digest('hex'),
        json:async()=>JSON.parse(buffer), arrayBuffer:async()=>buffer};
      objects.set(k,obj);
      return obj;
    }};
}
const base = 'https://forge.example';
const issuer = 'https://auth.example', aud='test-application';
const key = await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,
  publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'}, true, ['sign','verify']);
const jwk = await crypto.subtle.exportKey('jwk', key.publicKey);
const encoded = obj=>Buffer.from(JSON.stringify(obj)).toString('base64url');
async function signed(audience) {
  const input = encoded({alg:'RS256',kid:'test'}) + '.' + encoded({iss:issuer,aud:[audience],
    exp:Math.floor(Date.now()/1000)+600,email:'owner@example.com'});
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key.privateKey,Buffer.from(input));
  return input + '.' + Buffer.from(signature).toString('base64url');
}
test('authenticated uploads, retries, concurrency, validation and access control', async t=>{
  const bucket = memoryBucket();
  const token = await signed(aud);
  t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(url,issuer+'/cdn-cgi/access/certs');
    return Response.json({keys:[{...jwk,kid:'test'}]});
  });
  const send = (opts={})=>{
    const params=new URLSearchParams({game:'z1',tier:'HD',filename:'boots.png',...opts.query});
    return onRequestPost({request:new Request(base+'/art-upload/submit?'+params,{
      method:'POST', headers:{Origin:base,'Cf-Access-Jwt-Assertion':token,'Content-Type':'image/png',...opts.headers},
      body:opts.body??bytes}),env:{ARTWORK_LIBRARY:bucket,ART_ACCESS_AUD:aud,ART_ACCESS_ISSUER:issuer}});
  };
  await bucket.put(manifestKey, JSON.stringify({object_prefix:prefix,source_archive:'original.zip',files:[]}));
  assert.equal((await send({headers:{'Cf-Access-Jwt-Assertion':''}})).status,403);
  assert.equal((await send({headers:{Origin:'https://other.example'}})).status,403);
  assert.equal((await send({headers:{'Cf-Access-Jwt-Assertion':await signed('other')}})).status,403);
  for (const query of [{filename:'../boot.png'},{game:'nope'},{tier:'../masters'}])
    assert.equal((await send({query})).status,400);
  assert.equal((await send({body:bytes.subarray(0,40)})).status,400);
  const calls=await Promise.all([send(),send({query:{game:'sm',tier:'Sprite'}})]);
  for(const r of calls) assert.equal(r.status,200,JSON.stringify(await r.json()));
  const manifest = async()=> (await bucket.get(manifestKey)).json();
  assert.equal((await manifest()).files.length,2);
  const result = await (await send()).json();
  assert.equal(result.sha256,createHash('sha256').update(bytes).digest('hex'));
  assert.equal(result.width,1);
  assert.equal((await manifest()).files.length,2);
  const target=prefix+'z1/pickup/HD/boots.png';
  await bucket.put(target,'older bytes');
  assert.equal((await send()).status,409);
  assert.equal((await send({query:{replace:'true'}})).status,200);
  const put = bucket.put.bind(bucket);
  let fail = true;
  bucket.put = async(k,v,o)=>{
    if(k===manifestKey && fail){fail=false;throw Error('transient storage failure');}
    return put(k,v,o);
  };
  const q={query:{game:'m1',tier:'High quality'}};
  assert.equal((await send(q)).status,503);
  assert.equal((await send(q)).status,200);
  assert.equal((await manifest()).files.length,3);
  assert.equal((await manifest()).source_archive,'original.zip');
});
