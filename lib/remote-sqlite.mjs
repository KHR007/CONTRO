// A narrow Hrana HTTP adapter for the existing D1-style API. Every stream
// enables foreign keys before a statement or transaction starts.
function encode(value){
 if(value===null||value===undefined)return {type:'null'}
 if(typeof value==='string')return {type:'text',value}
 if(typeof value==='boolean')return {type:'integer',value:value?'1':'0'}
 if(typeof value==='number'&&Number.isSafeInteger(value))return {type:'integer',value:String(value)}
 if(typeof value==='number'&&Number.isFinite(value))return {type:'float',value}
 throw new TypeError('Unsupported database argument')
}
function decode(value){
 if(value.type==='null')return null
 if(value.type==='integer'){const number=Number(value.value);if(!Number.isSafeInteger(number))throw new Error('Database integer exceeds safe range');return number}
 if(value.type==='float'||value.type==='text')return value.value
 if(value.type==='blob')return Uint8Array.from(Buffer.from(value.base64,'base64'))
 throw new Error('Unsupported database result')
}
function rows(result){return result.rows.map(row=>Object.fromEntries(result.cols.map((col,i)=>[col.name,decode(row[i])]))) }
export function remoteDatabase({url,authToken,fetcher=fetch}){
 if(!url||!authToken)throw new Error('데이터베이스 연결 설정이 필요합니다.')
 const endpoint=new URL(url.replace(/^libsql:\/\//,'https://'))
 if(endpoint.protocol!=='https:'||endpoint.username||endpoint.password||endpoint.search||endpoint.hash)throw new Error('데이터베이스 주소를 확인하세요.')
 endpoint.pathname=endpoint.pathname.replace(/\/$/,'')+'/v2/pipeline'
 async function execute(statements,transaction){
  const steps=[{stmt:{sql:'PRAGMA foreign_keys=ON',want_rows:false}}]
  if(transaction)steps.push({condition:{type:'ok',step:0},stmt:{sql:'BEGIN IMMEDIATE',want_rows:false}})
  const offset=steps.length
  for(const statement of statements){const previous=steps.length-1;steps.push({condition:{type:'ok',step:previous},stmt:{sql:statement.sql,args:statement.args.map(encode),want_rows:true}})}
  if(transaction)steps.push({condition:{type:'ok',step:steps.length-1},stmt:{sql:'COMMIT',want_rows:false}})
  const response=await fetcher(endpoint,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+authToken},body:JSON.stringify({baton:null,requests:[{type:'batch',batch:{steps}},{type:'close'}]})})
  if(!response.ok)throw new Error('데이터베이스 연결에 실패했습니다.')
  const payload=await response.json(),entry=payload.results?.[0]
  if(entry?.type!=='ok'||entry.response?.type!=='batch')throw new Error('데이터베이스 요청에 실패했습니다.')
  const result=entry.response.result,issue=result?.step_errors?.find(Boolean)
  if(issue)throw new Error('데이터베이스 요청을 처리하지 못했습니다.')
  if(!result?.step_results||steps.some((_,i)=>!result.step_results[i]))throw new Error('데이터베이스 요청이 완료되지 않았습니다.')
  return result.step_results.slice(offset,offset+statements.length).map(r=>({results:rows(r),meta:{changes:r.affected_row_count}}))
 }
 return {
  prepare(sql){return {bind(...args){const statement={sql,args};return {statement,async first(){return (await execute([statement],false))[0].results[0]??null},async all(){return (await execute([statement],false))[0]},async run(){return (await execute([statement],false))[0]}}}}},
  async batch(operations){return execute(operations.map(op=>op.statement),true)}
 }
}
