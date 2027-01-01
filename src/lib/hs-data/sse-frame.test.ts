import {describe,it,expect} from 'vitest'
import {encodeSse,sseHeartbeat} from '../../../infra/hs-data/sse-frame'
describe('SSE wire format',()=>{
 it('uses actual LF and empty line rather than escaped text',()=>{
 const frame=encodeSse('snapshot',JSON.stringify({value:76}))
 expect(frame).toBe('event: snapshot\ndata: {"value":76}\n\n')
 expect([...Buffer.from(frame)].filter(x=>x===10)).toHaveLength(3)
 expect(frame.endsWith(String.fromCharCode(10,10))).toBe(true)
 })
 it('frames multiline data and rejects invalid event names',()=>{
 expect(encodeSse('snapshot','a\r\nb\nc')).toBe('event: snapshot\ndata: a\ndata: b\ndata: c\n\n')
 expect(()=>encodeSse('bad\nname','x')).toThrow('INVALID_EVENT')
 expect(sseHeartbeat()).toBe(': heartbeat\n\n')
 })
})
