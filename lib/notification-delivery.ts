export type Delivery={
 id:string;channel:'email'|'whatsapp';attempts:number;title:string;body:string;href:string;email:string;phone:string|null;school:string;
};
export function configuredChannels(env:Record<string,string|undefined>){
 const channels:string[]=[];
 if(env.RESEND_API_KEY&&env.NOTIFICATION_FROM_EMAIL&&env.APP_URL)channels.push('email');
 if(env.WHATSAPP_ACCESS_TOKEN&&env.WHATSAPP_PHONE_NUMBER_ID&&env.WHATSAPP_API_VERSION&&env.WHATSAPP_TEMPLATE_NAME&&env.APP_URL)channels.push('whatsapp');
 return channels;
}
export function deliveryRequest(job:Delivery,env:Record<string,string|undefined>):{url:string;init:RequestInit}{
 const link=new URL(job.href,env.APP_URL!).toString();
 if(job.channel==='email')return {
  url:'https://api.resend.com/emails',
  init:{method:'POST',headers:{Authorization:`Bearer ${env.RESEND_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':`acadely/${job.id}`},body:JSON.stringify({from:env.NOTIFICATION_FROM_EMAIL,to:[job.email],subject:`Acadely · ${job.title}`,text:`${job.school}\n\n${job.body}\n\nOpen Acadely: ${link}`})}
 };
 return {
  url:`https://graph.facebook.com/${env.WHATSAPP_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
  init:{method:'POST',headers:{Authorization:`Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',to:job.phone?.replace(/^\+/,''),type:'template',template:{name:env.WHATSAPP_TEMPLATE_NAME,language:{code:env.WHATSAPP_TEMPLATE_LANGUAGE||'en'},components:[{type:'body',parameters:[job.school,job.title,job.body.replace(/\s+/g,' '),link].map(text=>({type:'text',text}))}]}})}
 };
}
