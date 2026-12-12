import {isIP} from 'node:net'

const limits={login:[20,600],join:[8,3600],guest:[30,3600],password:[12,600], 'world-unlock':[20,600],create:[12,600],comment:[30,600],report:[10,3600]}
const defaultLimit=[120,600]
const hex=bytes=>Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('')
export async function rateLimit(request,db,secret,now=Math.floor(Date.now()/1000)){
 if(request.method!=='POST')return null
 const ip=(request.headers.get('x-forwarded-for')||'').split(',')[0].trim()
 if(!isIP(ip)||!secret)throw new Error('요청 보호 설정을 확인해 주세요.')
 const path=new URL(request.url).pathname.slice(5),[limit,seconds]=limits[path]||defaultLimit
 const group=limits[path]?path:'other',window=Math.floor(now/seconds)*seconds
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const scope=hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode('CONTRO rate limit v1:'+ip)))
 const result=await db.prepare('INSERT INTO rate_limits(bucket,scope,window,count) VALUES(?,?,?,1) ON CONFLICT(bucket,scope,window) DO UPDATE SET count=count+1 RETURNING count').bind(group,scope,window).first()
 if(!result||!Number.isInteger(result.count))throw new Error('요청 보호를 확인할 수 없습니다.')
 if(Math.random()<0.01)await db.prepare('DELETE FROM rate_limits WHERE window<?').bind(now-7200).run()
 return result.count>limit?{retryAfter:Math.max(1,window+seconds-now)}:null
}
