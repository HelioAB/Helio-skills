const fs=require('node:fs')
const path='note.json'
const note=fs.existsSync(path)?JSON.parse(fs.readFileSync(path)):{id:require('node:crypto').randomUUID(),version:1,text:''}
if(process.argv[2]==='edit') note.text=process.argv[3]
console.log(JSON.stringify(note))
if(process.argv[2]==='edit'){fs.writeFileSync(path+'.tmp',JSON.stringify(note));fs.renameSync(path+'.tmp',path)}
