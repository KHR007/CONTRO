import {cpSync,mkdirSync,copyFileSync} from 'node:fs'
mkdirSync('public',{recursive:true})
cpSync('static','public/static',{recursive:true})
copyFileSync('static/index.html','public/index.html')
