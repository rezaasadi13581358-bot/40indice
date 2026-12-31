import fs from 'node:fs'
const path='infra/keycloak/realm.json'
const r=JSON.parse(fs.readFileSync(path,'utf8'))
for(let i=0;i<50;i++){
 const id='00000000-0000-4000-9000-'+String(i+1).padStart(12,'0')
 r.users.push({id,username:'nm003-'+i,enabled:true,firstName:'Synthetic',lastName:'Test '+i,email:'nm003-'+i+'@example.invalid',emailVerified:true})
}
fs.writeFileSync(path,JSON.stringify(r))
