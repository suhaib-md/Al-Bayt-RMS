import { createHash, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import type { Config } from './config.js';
import { readSession, validateCsrf, consumeApprovalInTransaction, type AuthContext } from './auth.js';
import { executeCommand, appendAudit, type CommandContext } from './db/commands.js';
import { AppError } from './errors.js';
import { orderRecord, synchronizeKitchenOrderInTransaction } from './orders.js';
import { currentSessionRoot } from './table-sessions.js';
import type { RestaurantSettings } from '../shared/settings-contracts.js';
import { dispatchSchema, amendmentSchema, acknowledgeSchema, printRecoverySchema, reprintSchema, testPrinterSchema, type KitchenDocument, type KitchenView, type KitchenResult, type AmendmentPreview } from '../shared/kitchen-contracts.js';
import { createPrintJobInTransaction, printerRoute, readPrintJob, manuallyResolvePrintInTransaction, printEvent, printCursor } from './printing.js';
const time = (ctx: AuthContext) => ctx.now?.() ?? new Date().toISOString();
function settings(db: DatabaseSync, at: string) { const row=db.prepare('SELECT version,payload_json FROM settings_revisions WHERE effective_at<=? ORDER BY effective_at DESC,version DESC LIMIT 1').get(at); return {version:Number(row?.version ?? 0),value:row ? JSON.parse(String(row.payload_json)) as RestaurantSettings:null}; }
function parse<T>(schema: z.ZodType<T>, raw: unknown): T { const p=schema.safeParse(raw); if (!p.success) throw new AppError('INVALID_REQUEST',422,'Correct the kitchen fields.',false,undefined,Object.fromEntries(p.error.issues.map(i=>[i.path.join('.'),i.message]))); return p.data; }
function access(db: DatabaseSync, config: Config, token: string, ctx: AuthContext, write=false, csrf?: string) {
  if (csrf!==undefined) validateCsrf(db,token,csrf);
  const actor=readSession(db,config,token,ctx,{allowLocked:false,touch:write});
  if (!actor.capabilities.some(c=>['orders.manage','kitchen.manage'].includes(c))) throw new AppError('FORBIDDEN',403,'You do not have kitchen access.');
  if (write && config.environment==='production') throw new AppError('ACTIVATION_REQUIRED',403,'Complete production activation before kitchen operations.');
  return actor;
}
function orderContext(db: DatabaseSync, p: z.infer<typeof dispatchSchema>, at: string) {
  const order=orderRecord(db,p.orderId), current=settings(db,at), root=order.sessionId?currentSessionRoot(db,order.sessionId):null;
  if (order.version!==p.expectedVersion || order.status!=='open') throw new AppError('VERSION_CONFLICT',409,'Reload and review the current open order before dispatch or amendment.');
  if (current.version!==p.expectedSettingsVersion || (root?.id ?? null)!==p.expectedSessionId || (root?.version ?? null)!==p.expectedSessionVersion) throw new AppError('CONTEXT_CONFLICT',409,'Restaurant or table-session context changed. Reload and review.');
  if (db.prepare("SELECT day_id FROM active_business_day WHERE location_id='main'").get()?.day_id!==order.dayId || (root && root.status!=='open')) throw new AppError('DAY_SESSION_CONFLICT',409,'Review the active business day and seated party before dispatch.');
  return {order,root,settings:current};
}
function document(db: DatabaseSync, id: string): KitchenDocument { const row=db.prepare('SELECT payload_json FROM kitchen_documents WHERE id=?').get(id); if(!row) throw new AppError('NOT_FOUND',404,'Kitchen document not found.'); return JSON.parse(String(row.payload_json)); }
function insertDocument(db: DatabaseSync, value: KitchenDocument, actorId: string, sequence: number | null) {
  db.prepare('INSERT INTO kitchen_documents(id,kind,day_id,day_sequence,order_id,original_ticket_id,reference,created_at,actor_id,payload_json) VALUES (?,?,?,?,?,?,?,?,?,?)').run(value.id,value.kind,value.dayId,sequence,value.orderId,value.originalTicketId,value.reference,value.at,actorId,JSON.stringify(value)); printEvent(db,value.at);
}
function nextReference(db: DatabaseSync, dayId: string) {
  const day=db.prepare('SELECT trading_date,version FROM business_days WHERE id=?').get(dayId)!;
  const sequence=Number(db.prepare('SELECT COALESCE(MAX(day_sequence),0)+1 n FROM kitchen_documents WHERE day_id=?').get(dayId)!.n);
  if(sequence>999999) throw new AppError('KOT_LIMIT',422,'The day ticket sequence limit is reached.');
  return {sequence,reference:`TEST-KOT-${String(day.trading_date).replaceAll('-','')}-${day.version}-${String(sequence).padStart(6,'0')}`};
}
function amendmentPreview(db: DatabaseSync, p: z.infer<typeof amendmentSchema>, at: string): AmendmentPreview {
  const {order}=orderContext(db,p,at), original=document(db,p.ticketId), item=original.items.find(i=>i.lineId===p.lineId), line=order.lines.find(l=>l.id===p.lineId);
  if(original.kind!=='dispatch' || original.orderId!==order.id || !item || !line) throw new AppError('INVALID_AMENDMENT',422,'Choose a sent line on its original ticket.');
  const amendments=db.prepare("SELECT payload_json FROM kitchen_documents WHERE original_ticket_id=? AND kind='amendment'").all(original.id).map(r=>JSON.parse(String(r.payload_json)) as KitchenDocument);
  const remainingSent=item.quantity-amendments.reduce((sum,d)=>sum+d.items.filter(i=>i.lineId===p.lineId).reduce((n,i)=>n+i.quantity,0),0);
  if(remainingSent<=0 || p.reduceQuantity>remainingSent || line.quantity-p.reduceQuantity<line.allocatedQuantity || (!p.reduceQuantity && (p.note===null || p.note===line.note))) throw new AppError('INVALID_AMENDMENT',422,'Reduce only remaining uninvoiced sent quantity, or change its preparation note.');
  const amount=BigInt(p.reduceQuantity)*[line.snapshot.unitPricePaise,...line.snapshot.modifiers.map(m=>m.pricePaise),...line.snapshot.charges.map(c=>c.pricePaise)].reduce((n,x)=>n+BigInt(x),0n);
  if(amount>BigInt(Number.MAX_SAFE_INTEGER)) throw new AppError('AMOUNT_LIMIT',422,'The amendment exceeds supported bounds.');
  const token=createHash('sha256').update(JSON.stringify({p,original,line,remainingSent})).digest('hex');
  return {token,binding:{action:'kitchen.amend',entityId:order.id+':'+token,entityVersion:order.version+1,amountPaise:Number(amount),reason:p.reason},originalReference:original.reference,item:line.snapshot.item.name,remainingSent,reduceQuantity:p.reduceQuantity,previousNote:line.note,nextNote:p.note ?? line.note,requiresApproval:true};
}
export function readKitchen(db: DatabaseSync, config: Config, token: string, before: number | undefined, jobsBefore: number | undefined, ctx: AuthContext): KitchenView {
  const actor=access(db,config,token,ctx), current=settings(db,time(ctx));
  const tickets=db.prepare("SELECT d.ordinal,d.payload_json,a.ticket_id ack FROM kitchen_documents d LEFT JOIN kitchen_acknowledgements a ON a.ticket_id=d.id WHERE d.kind IN ('dispatch','amendment') AND (? IS NULL OR d.ordinal<?) ORDER BY d.ordinal DESC LIMIT 51").all(before ?? null,before ?? null);
  const jobs=actor.staff.role==='kitchen' ? [] : db.prepare('SELECT id,ordinal FROM print_jobs WHERE (? IS NULL OR ordinal<?) ORDER BY ordinal DESC LIMIT 51').all(jobsBefore ?? null,jobsBefore ?? null);
  return {tickets:tickets.slice(0,50).map(r=>{const d=JSON.parse(String(r.payload_json)) as KitchenDocument;return {document:d,acknowledged:!!r.ack,awaitingAcknowledgement:d.kind==='amendment'&&!r.ack};}),beforeOrdinal:tickets.length>50?Number(tickets[49].ordinal):null,jobs:jobs.slice(0,50).map(r=>readPrintJob(db,String(r.id))),jobsBeforeOrdinal:jobs.length>50?Number(jobs[49].ordinal):null,routes:actor.staff.role==='kitchen'?[]:[printerRoute(current.value,'kitchen'),printerRoute(current.value,'counter')],settingsVersion:current.version,canDispatch:config.environment!=='production' && actor.capabilities.includes('orders.manage') && (actor.staff.role==='owner'||current.value?.limits.orderWriter==='operator'),canRecover:actor.staff.role==='owner' && config.environment!=='production',physicalPrinterStatus:'unknown',cursor:printCursor(db)};
}
export function kitchenOutcome(db: DatabaseSync, config: Config, token: string, key: string, ctx: AuthContext): KitchenResult | null {
  const actor=access(db,config,token,ctx); parse(z.string().uuid(),key); const row=db.prepare('SELECT result_json FROM command_results WHERE actor_id=? AND request_key=?').get(actor.staff.id,key);
  if(!row) return null; const result=JSON.parse(String(row.result_json)); return (result.ticketId || result.jobId) && !('orderId' in result && !('ticketId' in result)) ? result as KitchenResult:null;
}
export function kitchenOperation(db: DatabaseSync, config: Config, token: string, csrf: string, key: string, operation: string, raw: unknown, ctx: AuthContext): KitchenResult | AmendmentPreview {
  const actor=access(db,config,token,ctx,operation!=='amend-preview',csrf), at=time(ctx);
  if(['dispatch','amend','amend-preview'].includes(operation) && (!actor.capabilities.includes('orders.manage') || (actor.staff.role!=='owner' && settings(db,at).value?.limits.orderWriter!=='operator'))) throw new AppError('FORBIDDEN',403,'Current order policy does not permit this kitchen change.');
  if(['reprint','resolve','test-print'].includes(operation) && actor.staff.role!=='owner') throw new AppError('FORBIDDEN',403,'Only the owner can review printer recovery or tests.');
  const envelope=parse(z.object({payload:z.unknown(),approvalToken:z.string().max(128).nullable()}).strict(),raw);
  if(operation==='amend-preview') return amendmentPreview(db,parse(amendmentSchema,envelope.payload),at);
  const schema=operation==='dispatch'?dispatchSchema:operation==='amend'?amendmentSchema.safeExtend({previewToken:z.string().length(64)}):operation==='acknowledge'?acknowledgeSchema:operation==='reprint'?reprintSchema:operation==='resolve'?printRecoverySchema:operation==='test-print'?testPrinterSchema:null;
  if(!schema) throw new AppError('NOT_FOUND',404,'Kitchen operation not found.');
  const checked=parse(schema as z.ZodType<unknown>,envelope.payload);
  const command: CommandContext={actorId:actor.staff.id,requestId:ctx.requestId,requestKey:key,now:()=>at,id:ctx.id,authorize:()=>{const fresh=access(db,config,token,ctx,true); if(['dispatch','amend'].includes(operation) && !fresh.capabilities.includes('orders.manage')) throw new AppError('FORBIDDEN',403,'Order access is required.');}};
  return executeCommand(db,command,'kitchen.'+operation,schema as z.ZodType<unknown>,checked,payload=>{
    if(operation==='acknowledge') { const p=payload as z.infer<typeof acknowledgeSchema>, d=document(db,p.ticketId); if(d.kind!=='amendment') throw new AppError('INVALID_TRANSITION',422,'Acknowledge an important amendment.'); db.prepare('INSERT OR IGNORE INTO kitchen_acknowledgements VALUES (?,?,?)').run(d.id,actor.staff.id,at); printEvent(db,at); appendAudit(db,command,{action:'kitchen.acknowledge',entityId:d.id,reason:'Important amendment acknowledged.'}); return {ticketId:d.id,acknowledged:true}; }
    if(operation==='reprint' || operation==='resolve') {
      const p=payload as z.infer<typeof printRecoverySchema>, job=readPrintJob(db,p.jobId);
      if(job.version!==p.expectedVersion || job.state==='sending') throw new AppError('PRINT_STATE_CONFLICT',409,'Print request changed or is transmitting. Reload and review.');
      let jobId=job.id;
      if(operation==='resolve') manuallyResolvePrintInTransaction(db,job,at,actor.staff.id,p.reason);
      else { const current=settings(db,at); if(current.version!==(payload as z.infer<typeof reprintSchema>).expectedSettingsVersion) throw new AppError('CONFIGURATION_CHANGED',409,'Printer configuration changed. Reload and review the duplicate destination.'); if(job.state!=='manually-resolved') manuallyResolvePrintInTransaction(db,job,at,actor.staff.id,'Superseded by authorised duplicate: '+p.reason); jobId=createPrintJobInTransaction(db,job.document,printerRoute(current.value,job.route.role),actor.staff.id,at,p.reason,true); }
      appendAudit(db,command,{action:'kitchen.'+operation,entityId:job.id,reason:p.reason}); return {jobId};
    }
    if(operation==='test-print') {
      const p=payload as z.infer<typeof testPrinterSchema>, current=settings(db,at); if(current.version!==p.expectedSettingsVersion) throw new AppError('CONFIGURATION_CHANGED',409,'Reload the current printer configuration.');
      const d:KitchenDocument={id:randomUUID(),kind:'test',reference:'TEST-PRINT-'+randomUUID(),dayId:null,orderId:null,orderReference:null,originalTicketId:null,originalReference:null,destination:p.role+' printer test',at,actor:actor.staff.loginId,reason:'Explicit printer-role test.',orderNote:'',packing:'',items:[{lineId:randomUUID(),name:'TEST Long English Chicken Biryani With Descriptive Modifiers',variant:'Full portion',modifiers:['TEST mild spice','TEST sauce separately'],quantity:999,note:'TEST printable English note'}]};
      insertDocument(db,d,actor.staff.id,null); const jobId=createPrintJobInTransaction(db,d,printerRoute(current.value,p.role),actor.staff.id,at,d.reason); appendAudit(db,command,{action:'kitchen.test-print',entityId:d.id,reason:d.reason}); return {ticketId:d.id,jobId};
    }
    const p=payload as z.infer<typeof dispatchSchema>, {order,root,settings:current}=orderContext(db,p,at), ref=nextReference(db,order.dayId);
    let approval:ReturnType<typeof consumeApprovalInTransaction>|undefined;
    const d:KitchenDocument={id:randomUUID(),kind:operation==='dispatch'?'dispatch':'amendment',reference:ref.reference,dayId:order.dayId,orderId:order.id,orderReference:order.reference,originalTicketId:null,originalReference:null,destination:root ? 'Table: '+root.tables.map(t=>t.label).join(', ') : 'Takeaway: '+order.reference,at,actor:actor.staff.loginId,reason:'Incremental dispatch without settlement.',orderNote:order.meta.note,packing:[order.meta.packing==='parcel'?'Parcel':'',order.meta.packingNote].filter(Boolean).join(' / '),items:[]};
    if(operation==='dispatch') {
      d.items=order.lines.filter(l=>l.quantity>l.sentQuantity).map(l=>({lineId:l.id,name:l.snapshot.item.name,variant:l.snapshot.variant.name,modifiers:l.snapshot.modifiers.map(m=>m.name),quantity:l.quantity-l.sentQuantity,note:l.note}));
      if(!d.items.length) throw new AppError('NOTHING_UNSENT',409,'There is no new unsent quantity to dispatch.');
    } else {
      const {previewToken,...core}=payload as z.infer<typeof amendmentSchema> & {previewToken:string}, preview=amendmentPreview(db,core,at), original=document(db,core.ticketId), line=order.lines.find(l=>l.id===core.lineId)!;
      if(preview.token!==previewToken) throw new AppError('PREVIEW_CONFLICT',409,'The amendment changed. Review a new preview.');
      if(!envelope.approvalToken) throw new AppError('APPROVAL_REQUIRED',403,'Fresh owner approval is required for a sent amendment.');
      approval=consumeApprovalInTransaction(db,envelope.approvalToken,actor.staff.id,preview.binding,ctx);
      d.originalTicketId=original.id; d.originalReference=original.reference; d.reason=core.reason; d.items=[{lineId:line.id,name:line.snapshot.item.name,variant:line.snapshot.variant.name,modifiers:line.snapshot.modifiers.map(m=>m.name),quantity:core.reduceQuantity,note:preview.nextNote,previousNote:line.note,prepared:core.prepared,wasteReason:core.wasteReason}];
    }
    insertDocument(db,d,actor.staff.id,ref.sequence);
    const result=synchronizeKitchenOrderInTransaction(db,config,d.id,order.version,command);
    const jobId=createPrintJobInTransaction(db,d,printerRoute(current.value,'kitchen'),actor.staff.id,at,d.reason);
    appendAudit(db,command,{action:'kitchen.'+operation,entityId:d.id,reason:d.reason,...(approval?{approverId:approval.approverId,approval:{approvalId:approval.approvalId,action:'kitchen.amend',entityVersion:result.version,amountPaise:(amendmentPreviewAmount(d,order))}}:{})});
    return {ticketId:d.id,reference:d.reference,orderId:order.id,version:result.version,jobId};
  });
}
function amendmentPreviewAmount(d: KitchenDocument, order: ReturnType<typeof orderRecord>) { const l=order.lines.find(l=>l.id===d.items[0].lineId)!; return Number(BigInt(d.items[0].quantity)*[l.snapshot.unitPricePaise,...l.snapshot.modifiers.map(m=>m.pricePaise),...l.snapshot.charges.map(c=>c.pricePaise)].reduce((n,x)=>n+BigInt(x),0n)); }
