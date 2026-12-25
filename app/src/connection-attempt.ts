// A UI attempt is independently cancellable even when SDK promises never settle.
export function abortable<T>(promise:Promise<T>,signal:AbortSignal):Promise<T>{
 return new Promise((resolve,reject)=>{
  const onAbort=()=>{cleanup();reject(Error('WalletConnect cancelled.'))};
  const cleanup=()=>signal.removeEventListener('abort',onAbort);
  signal.addEventListener('abort',onAbort,{once:true});
  if(signal.aborted)onAbort();
  promise.then(value=>{cleanup();if(!signal.aborted)resolve(value)},error=>{cleanup();reject(error)});
 });
}
export class ConnectionAttempts {
 private current:AbortController|null=null;
 start(){this.cancel();const c=new AbortController();this.current=c;return c}
 isCurrent(c:AbortController){return this.current===c&&!c.signal.aborted}
 finish(c:AbortController){if(!this.isCurrent(c))return false;this.current=null;return true}
 cancel(){const c=this.current;this.current=null;c?.abort()}
}
