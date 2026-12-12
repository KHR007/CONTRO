import {handle} from '../api.mjs'
import {remoteDatabase} from '../lib/remote-sqlite.mjs'
import {rateLimit} from '../lib/rate-limit.mjs'

export default {
 async fetch(request){
  if(!process.env.TURSO_DATABASE_URL||!process.env.TURSO_AUTH_TOKEN)return Response.json({error:'데이터베이스가 아직 연결되지 않았습니다.'},{status:503,headers:{'cache-control':'no-store'}})
  if(!['GET','HEAD'].includes(request.method)){
   const length=Number(request.headers.get('content-length'))
   if(length>1950000)return Response.json({error:'요청 크기가 너무 큽니다.'},{status:413})
   if((await request.clone().arrayBuffer()).byteLength>1950000)return Response.json({error:'요청 크기가 너무 큽니다.'},{status:413})
  }
  try{
   if(request.method==='POST'&&request.headers.get('sec-fetch-site')==='cross-site')return Response.json({error:'요청 출처를 확인해 주세요.'},{status:403})
   const db=remoteDatabase({url:process.env.TURSO_DATABASE_URL,authToken:process.env.TURSO_AUTH_TOKEN})
   const limited=await rateLimit(request,db,process.env.TURSO_AUTH_TOKEN)
   if(limited)return Response.json({error:'요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.'},{status:429,headers:{'retry-after':String(limited.retryAfter),'cache-control':'no-store'}})
   return await handle(request,db,{})
  }
  catch{return Response.json({error:'데이터베이스 연결 설정을 확인해 주세요.'},{status:503,headers:{'cache-control':'no-store'}})}
 }
}
