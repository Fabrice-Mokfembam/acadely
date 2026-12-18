import {timingSafeEqual} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {configuredChannels,deliveryRequest,type Delivery} from '../../../../lib/notification-delivery';

export const dynamic='force-dynamic';
export async function POST(request:Request){
 const secret=process.env.NOTIFICATION_CRON_SECRET;
 const supplied=request.headers.get('authorization')||'';
 const expected=`Bearer ${secret}`;
 if(!secret||Buffer.byteLength(supplied)!==Buffer.byteLength(expected)||!timingSafeEqual(Buffer.from(supplied),Buffer.from(expected)))return Response.json({error:'Unauthorized'},{status:401});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return Response.json({error:'Supabase is not configured'},{status:503});
 const supabase=createClient(url,key,{auth:{persistSession:false}});
 const reminder=await supabase.rpc('queue_deadline_reminders');
 if(reminder.error)return Response.json({error:'Could not generate reminders'},{status:500});
 const channels=configuredChannels(process.env);
 if(!channels.length)return Response.json({configured:[],sent:0,message:'In-app reminders generated. Configure delivery providers.'});
 const claimed=await supabase.rpc('claim_notification_delivery',{p_channels:channels,p_limit:8});
 if(claimed.error)return Response.json({error:'Could not claim notifications'},{status:500});
 let sent=0,failed=0,unrecorded=0;
 for(const job of claimed.data as Delivery[]){
  let success=false,retry=false,errorMessage='';
  try{
   const {url,init}=deliveryRequest(job,process.env);
   const response=await fetch(url,{...init,signal:AbortSignal.timeout(8000)});
   success=response.ok;
   retry=job.channel==='email'&&(response.status===429||response.status>=500);
   if(!success)errorMessage=`Provider HTTP ${response.status}`;
  }catch{errorMessage='Provider connection failed or delivery outcome unknown';retry=job.channel==='email'}
  const result=await supabase.rpc('finish_notification_delivery',{p_id:job.id,p_success:success,p_error:errorMessage,p_retry:retry});
  if(result.error)unrecorded++;
  else if(success)sent++;else failed++;
 }
 return Response.json({configured:channels,sent,failed,unrecorded},{status:unrecorded?500:200});
}
export const GET=POST;
