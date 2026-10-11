import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:http';
import {once} from 'node:events';
import type {AddressInfo} from 'node:net';
import {kitchenFixture} from './helpers/kitchen-fixture.js';
import {createExecutor} from '../src/server/db/executor.js';
import {createApp} from '../src/server/app.js';
import type {KitchenResult,KitchenView} from '../src/shared/kitchen-contracts.js';
test('real competing HTTP dispatch has one KOT/queue outcome; role/CSRF/origin/cursor/print recovery and actor lookup are enforced',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'rms-kitchen-api-')),f=kitchenFixture(join(dir,'test.sqlite'),10,new Date().toISOString());const operator=f.staff('operator'),kitchen=f.staff('kitchen'),order=f.create(),payload=f.base(order.orderId),config=f.config;f.db.close();
 const executor=createExecutor(config),hints:number[]=[];executor.onKitchenChanged(n=>hints.push(n));const server=createServer(createApp(executor,config));server.listen(0,'127.0.0.1');await once(server,'listening');const root=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
 const headers=(actor:typeof f.owner)=>({Cookie:'rms_session='+actor.sessionToken,'X-CSRF-Token':actor.csrfToken});
 const request=(path:string,body?:unknown,extra:Record<string,string>=headers(f.owner))=>fetch(root+path,{method:body===undefined?'GET':'POST',headers:{Origin:`http://127.0.0.1:${config.port}`,'Content-Type':'application/json',...extra},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const write=(op:string,p:unknown,actor=f.owner,key=randomUUID(),overrides:Record<string,string>={})=>request('/api/v1/kitchen/'+op,{payload:p,approvalToken:null},{...headers(actor),'Idempotency-Key':key,...overrides});
 try{
  assert.equal((await write('dispatch',payload,kitchen)).status,403);assert.equal((await write('dispatch',payload,f.owner,randomUUID(),{'X-CSRF-Token':'bad'})).status,403);assert.equal((await write('dispatch',payload,f.owner,randomUUID(),{Origin:'http://evil.invalid'})).status,403);assert.equal((await write('dispatch',{...payload,price:100})).status,422);
  const keys=[randomUUID(),randomUUID()],responses=await Promise.all([write('dispatch',payload,f.owner,keys[0]),write('dispatch',payload,operator,keys[1])]);assert.deepEqual(responses.map(r=>r.status).sort(),[201,409]);const index=responses.findIndex(r=>r.status===201),actor=index===0?f.owner:operator,other=index===0?operator:f.owner,result=(await responses[index].json() as {data:KitchenResult}).data;assert.equal(hints.length,1);
  const replay=await write('dispatch',payload,actor,keys[index]);assert.equal(replay.status,201);assert.deepEqual((await replay.json() as {data:KitchenResult}).data,result);assert.equal(hints.length,1);assert.equal((await(await request('/api/v1/kitchen/operations/'+keys[index],undefined,headers(other))).json() as {data:KitchenResult|null}).data,null);
  const viewResponse=await request('/api/v1/kitchen');assert.equal(viewResponse.headers.get('cache-control'),'no-store');const text=await viewResponse.text();assert(!text.includes('9999999999')&&!text.includes('PRIVATE NAME')&&!text.includes('20500'));const view=(JSON.parse(text) as {data:KitchenView}).data;assert.equal(view.tickets.length,1);assert.equal(view.jobs.length,1);assert.equal((await request('/api/v1/kitchen?beforeOrdinal=-1')).status,422);
  const job=view.jobs[0],recovery={jobId:job.id,expectedVersion:job.version,expectedSettingsVersion:1,reason:'TEST verified duplicate recovery',confirmed:true};assert.equal((await write('reprint',recovery,operator)).status,403);const reprint=await write('reprint',recovery);assert.equal(reprint.status,201);const after=(await(await request('/api/v1/kitchen')).json() as {data:KitchenView}).data;assert.equal(after.tickets.length,1);assert.equal(after.jobs.length,2);assert.equal(after.jobs[0].document.id,result.ticketId);assert(after.jobs[0].text.includes('DUPLICATE'));
  const kitchenView=(await(await request('/api/v1/kitchen',undefined,headers(kitchen))).json() as {data:KitchenView}).data;assert.equal(kitchenView.jobs.length,0);assert.equal(kitchenView.routes.length,0);assert.equal(kitchenView.tickets.length,1);
  await request('/api/v1/auth/lock',{},headers(actor));assert.equal((await write('dispatch',payload,actor,keys[index])).status,423);
 }finally{await new Promise<void>(resolve=>server.close(()=>resolve()));await executor.close();rmSync(dir,{recursive:true,force:true});}
});
