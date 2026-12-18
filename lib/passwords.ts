export function generateTemporaryPassword():string {
 const groups=['ABCDEFGHJKLMNPQRSTUVWXYZ','abcdefghijkmnopqrstuvwxyz','23456789','!@#$'];
 const choose=(characters:string)=>characters[crypto.getRandomValues(new Uint32Array(1))[0]%characters.length];
 const password=groups.map(choose);
 while(password.length<8)password.push(choose(groups.join('')));
 for(let i=password.length-1;i>0;i--){
  const j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);
  [password[i],password[j]]=[password[j],password[i]];
 }
 return password.join('');
}
