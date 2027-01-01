// Wire encoding for the disposable SSE harness. Explicit LF bytes avoid double escaping.
const LF=String.fromCharCode(10)
export function encodeSse(event:string,data:string):string{
 if(!/^[a-z][a-z0-9_-]*$/.test(event))throw Error('INVALID_EVENT')
 return 'event: '+event+LF+data.split(/\r\n|\r|\n/).map(line=>'data: '+line).join(LF)+LF+LF
}
export const sseHeartbeat=()=>': heartbeat'+LF+LF
