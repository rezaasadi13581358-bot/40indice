import assert from 'node:assert/strict'
import pg from 'pg'
import {performance} from 'node:perf_hooks'
import {setTimeout as delay} from 'node:timers/promises'
import {readFile} from 'node:fs/promises'
assert.equal(process.env.PGHOST,'localhost');assert.equal(process.env.PGDATABASE,'nm_core_test')
const pool=new pg.Pool({max:20})
async function run(mode){
 const samples=[]
 const start=performance.now()
 await Promise.all(Array.from({length:16},async(_,i)=>{
 const db=await pool.connect(),t=performance.now()
 try{
 await db.query('BEGIN')
 if(mode==='global')await db.query('SELECT pg_advisory_xact_lock(93003)')
 else{
 await db.query('SELECT pg_advisory_xact_lock_shared(93003)')
 await db.query('SELECT pg_advisory_xact_lock_shared(93004,hashtext($1))',['rep-'+i])
 await db.query('SELECT pg_advisory_xact_lock(93005,hashtext($1))',['record-'+i])
 }
 await db.query('SELECT pg_sleep(0.025)')
 await db.query('COMMIT');samples.push(performance.now()-t)
 }finally{db.release()}
 }))
 samples.sort((a,b)=>a-b)
 const ms=performance.now()-start
 return {ms,p95:samples[Math.ceil(samples.length*.95)-1],throughput:16000/ms}
}
try{
 await run('global')
 const baseline=await run('global')
 console.log('OPT003 baseline lock microbenchmark',JSON.stringify(baseline))
 await pool.query(await readFile('infra/negar-opt003/locks.sql','utf8'))
 const granular=await run('granular')
 console.log('OPT003 candidate lock microbenchmark',JSON.stringify(granular))
 assert.ok(granular.ms<baseline.ms,'Independent record locks must overlap in controlled workload')
 const a=await pool.connect(),b=await pool.connect()
 try{
 await a.query('BEGIN');await b.query('BEGIN')
 await a.query('SELECT pg_advisory_xact_lock_shared(93003)')
 await a.query("SELECT pg_advisory_xact_lock_shared(93004,hashtext('rep-a'))")
 await a.query("SELECT pg_advisory_xact_lock(93005,hashtext('record-a'))")
 assert.equal((await b.query("SELECT pg_try_advisory_xact_lock(93004,hashtext('rep-a')) AS ok")).rows[0].ok,false)
 assert.equal((await b.query("SELECT pg_try_advisory_xact_lock(93005,hashtext('record-a')) AS ok")).rows[0].ok,false)
 assert.equal((await b.query("SELECT pg_try_advisory_xact_lock(93005,hashtext('record-b')) AS ok")).rows[0].ok,true)
 assert.equal((await b.query('SELECT pg_try_advisory_xact_lock(93003) AS ok')).rows[0].ok,false)
 console.log('OPT003 lock primitive exclusion and independent record overlap passed')
 }finally{await a.query('ROLLBACK');await b.query('ROLLBACK');a.release();b.release()}
}finally{await pool.end()}
