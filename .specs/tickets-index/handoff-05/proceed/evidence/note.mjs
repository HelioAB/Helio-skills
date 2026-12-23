import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
const [op,key,value]=process.argv.slice(2)
const id=op==='create'?randomUUID():key
if(!/^[a-f0-9-]{36}$/.test(id))throw Error('invalid ID')
const file=id+'.json'
if(op==='create'){
 fs.writeFileSync(file,JSON.stringify({id,body:key}),{flag:'wx'})
 console.log(id)
}else{
 const record=JSON.parse(fs.readFileSync(file))
 if(record.id!==id)throw Error('identity mismatch')
 if(op==='open')console.log(record.id,record.body)
 if(op==='edit'){fs.writeFileSync(file+'.tmp',JSON.stringify({...record,body:value}),{flag:'wx'});fs.renameSync(file+'.tmp',file)}
 if(op==='export' && !/^[a-z]+[.]txt$/.test(value))throw Error('path');if(op==='export')fs.writeFileSync(value,record.body,{flag:'wx'})
}
