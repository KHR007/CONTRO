import {readdirSync,readFileSync,writeFileSync,mkdirSync,copyFileSync,cpSync} from 'node:fs'
import {join,relative} from 'node:path'
export function assets(){
 const map={},types={js:'text/javascript',html:'text/html',css:'text/css',svg:'image/svg+xml',txt:'text/plain'}
 function walk(dir){for(const f of readdirSync(dir,{withFileTypes:true})){const path=join(dir,f.name);if(f.isDirectory())walk(path);else{let url='/'+relative('.',path).replaceAll('\\','/');map[url]=[types[f.name.split('.').pop()]+'; charset=utf-8',readFileSync(path,'utf8')]}}}
 walk('static');map['/']=map['/static/index.html'];return map
}
if(process.argv.includes('--build')){
 mkdirSync('dist/server',{recursive:true});mkdirSync('dist/.openai',{recursive:true});copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
 cpSync('drizzle','dist/drizzle',{recursive:true})
 writeFileSync('dist/server/index.js',readFileSync('api.mjs','utf8')+'\nconst bundled='+JSON.stringify(assets())+';\nexport default {fetch(request,env){return handle(request,env.DB,bundled)}}')
}
