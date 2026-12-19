import {createClient} from '@supabase/supabase-js';
import {normalizePhone} from '../../../lib/teacher-login';
export async function POST(request:Request){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const publishable=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 const secret=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!publishable||!secret)return Response.json({error:'Configure SUPABASE_SECRET_KEY on the server to create teacher accounts.'},{status:503});
 const token=request.headers.get('authorization')?.replace(/^Bearer /,'');if(!token)return Response.json({error:'Sign in first.'},{status:401});
 const scoped=createClient(url,publishable,{global:{headers:{Authorization:`Bearer ${token}`}},auth:{persistSession:false}});
 const {data:{user},error}=await scoped.auth.getUser(token);if(error||!user)return Response.json({error:'Invalid session.'},{status:401});
 let body:Record<string,unknown>;try {body=await request.json() as Record<string,unknown>;if(!body||typeof body!=='object')throw Error();}catch{return Response.json({error:'Invalid request.'},{status:400});}
 const {data:membership}=await scoped.from('memberships').select('role').eq('school_id',body.school_id).eq('user_id',user.id).single();
 if(membership?.role!=='admin')return Response.json({error:'School administrator required.'},{status:403});
 const email=typeof body.email==='string'?body.email.trim():'';
 const rawPhone=typeof body.phone_number==='string'?body.phone_number.trim():'';
 const phone=normalizePhone(rawPhone);
 if(typeof body.name!=='string'||body.name.trim().length<2||typeof body.password!=='string'||body.password.length<6)return Response.json({error:'Enter a name and a temporary password of at least 6 characters.'},{status:400});
 if((email&&!/^\S+@\S+\.\S+$/.test(email))||(rawPhone&&!phone)||(!email&&!phone))return Response.json({error:'Enter a valid email address or phone number (or both).'},{status:400});
 const whatsapp=typeof body.whatsapp_number==='string'?body.whatsapp_number.trim():'';
 if(whatsapp&&!/^\+[1-9][0-9]{7,14}$/.test(whatsapp))return Response.json({error:'Enter a valid international WhatsApp number.'},{status:400});
 if(body.whatsapp_opt_in===true&&!whatsapp)return Response.json({error:'WhatsApp consent requires a number.'},{status:400});
 const admin=createClient(url,secret,{auth:{persistSession:false}});
 const {data:created,error:createError}=await admin.auth.admin.createUser({...(email?{email,email_confirm:true}:{}),...(phone?{phone,phone_confirm:true}:{}),password:body.password,user_metadata:{name:body.name}});
 if(createError)return Response.json({error:createError.message},{status:400});
 const {error:insertError}=await admin.from('memberships').insert({school_id:body.school_id,user_id:created.user.id,name:body.name.trim(),email,role:'teacher',phone_number:phone,email_notifications:!!email,...(whatsapp?{whatsapp_number:whatsapp,whatsapp_opt_in:body.whatsapp_opt_in===true}:{})});
 if(insertError){await admin.auth.admin.deleteUser(created.user.id);return Response.json({error:insertError.message},{status:400});}
 return Response.json({ok:true,user_id:created.user.id});
}
