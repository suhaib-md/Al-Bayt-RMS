import type { DatabaseExecutor } from './db/executor.js';
import { simulatorAdapter, type PrintAdapter, type AdapterResult } from './printing.js';
/** External IO runs outside the database worker and outside any transaction. */
export function startPrintService(executor: DatabaseExecutor, adapter: PrintAdapter = simulatorAdapter) {
  let stopped=false, running: Promise<void> | null=null;
  async function deliver() {
    const claimed=await executor.claimPrint(); if (!claimed) return;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let result: AdapterResult;
    try { result=await Promise.race([adapter.send(claimed.job),new Promise<AdapterResult>(resolve=>{timeout=setTimeout(()=>resolve({state:'uncertain',detail:'Adapter timed out after transmission may have begun. Review before duplicate reprint.'}),5000);})]); }
    catch { result={state:'uncertain',detail:'Adapter ended without a definite pre-transmission failure. Review before duplicate reprint.'}; }
    finally { if(timeout) clearTimeout(timeout); }
    await executor.finishPrint(claimed.job.id,claimed.attemptId,result);
  }
  const tick=()=>{ if(stopped || running) return; running=deliver().catch(()=>{/* Durable sending state is reconciled to uncertain on restart; never blindly retransmit. */}).finally(()=>{running=null;}); };
  const timer=setInterval(tick,500); tick();
  return async()=>{stopped=true;clearInterval(timer);await running;};
}
