import {createClient} from '@supabase/supabase-js';
export async function POST(request:Request){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const publishable=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 const secret=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!publishable||!secret)return Response.json({error:'Supabase server credentials are not configured.'},{status:503});
 const token=request.headers.get('authorization')?.replace(/^Bearer /,'');
 if(!token)return Response.json({error:'Sign in first.'},{status:401});
 const scoped=createClient(url,publishable,{global:{headers:{Authorization:`Bearer ${token}`}},auth:{persistSession:false}});
 const {data:{user},error:userError}=await scoped.auth.getUser(token);
 if(userError||!user)return Response.json({error:'Invalid session.'},{status:401});
 const admin=createClient(url,secret,{auth:{persistSession:false}});
 const {data:owner}=await admin.from('platform_admins').select('user_id').eq('user_id',user.id).maybeSingle();
 if(!owner)return Response.json({error:'Platform owner access required.'},{status:403});
 let body:Record<string,unknown>;
 try{body=await request.json() as Record<string,unknown>}catch{return Response.json({error:'Invalid request.'},{status:400})}
 const name=String(body.name||'').trim(),email=String(body.email||'').trim().toLowerCase(),password=String(body.password||''),school=String(body.school||'').trim(),address=String(body.address||'').trim(),year=String(body.year||'').trim();
 if(name.length<2||name.length>120||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<6||school.length<2||school.length>200||!/^20\d{2}\/20\d{2}$/.test(year))return Response.json({error:'Enter valid administrator, school and password details.'},{status:400});
 const {data:created,error:createError}=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{name,must_change_password:true}});
 if(createError)return Response.json({error:createError.message},{status:400});
 const {data:schoolId,error:schoolError}=await admin.rpc('platform_create_school',{p_user:created.user.id,p_admin_name:name,p_admin_email:email,p_school_name:school,p_address:address,p_year:year,p_actor:user.id});
 if(schoolError){await admin.auth.admin.deleteUser(created.user.id);return Response.json({error:schoolError.message},{status:400})}
 return Response.json({ok:true,school_id:schoolId,school_name:school,administrator:name,email});
}

export async function PATCH(request:Request){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 const secret=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key||!secret)return Response.json({error:'Supabase server credentials are not configured.'},{status:503});
 const token=request.headers.get('authorization')?.replace(/^Bearer /,'');
 if(!token)return Response.json({error:'Sign in first.'},{status:401});
 const scoped=createClient(url,key,{global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false}});
 const {data:{user},error:authError}=await scoped.auth.getUser(token);
 if(authError||!user)return Response.json({error:'Invalid session.'},{status:401});
 const admin=createClient(url,secret,{auth:{persistSession:false}});
 const {data:owner,error:ownerError}=await admin.from('platform_admins').select('user_id').eq('user_id',user.id).maybeSingle();
 if(ownerError||!owner)return Response.json({error:'Platform owner access required.'},{status:403});
 let body:Record<string,unknown>;
 try{body=await request.json();if(!body||typeof body!=='object')throw Error()}catch{return Response.json({error:'Invalid request.'},{status:400})}
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const schoolId=String(body.school_id||'');
 if(!uuid.test(schoolId))return Response.json({error:'Select a valid school.'},{status:400});
 if(body.kind==='school'){
  const name=String(body.name||'').trim(),address=String(body.address||'').trim(),year=String(body.year||'').trim();
  if(name.length<2||name.length>200||address.length>500||!/^20\d{2}\/20\d{2}$/.test(year))return Response.json({error:'Enter valid school details.'},{status:400});
  const {data,error}=await admin.from('schools').update({name,address,year}).eq('id',schoolId).select('id').maybeSingle();
  if(error||!data)return Response.json({error:error?.message||'School not found.'},{status:400});
  await admin.from('audit_log').insert({school_id:schoolId,actor:user.id,operation:'platform_update_school',details:{name,address,year}});
  return Response.json({ok:true});
 }
 if(body.kind==='administrator'){
  const userId=String(body.user_id||''),name=String(body.name||'').trim(),email=String(body.email||'').trim().toLowerCase();
  if(!uuid.test(userId)||name.length<2||name.length>120||email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email))return Response.json({error:'Enter a valid administrator name and email.'},{status:400});
  const {data:allowed,error:permissionError}=await scoped.rpc('platform_can_reset_school_admin',{p_school:schoolId,p_user:userId});
  if(permissionError||allowed!==true)return Response.json({error:'This administrator cannot be edited from the platform.'},{status:403});
  const {data:member,error:memberError}=await admin.from('memberships').select('name,email').eq('school_id',schoolId).eq('user_id',userId).eq('role','admin').single();
  if(memberError||!member)return Response.json({error:'Administrator not found.'},{status:404});
  const {data:account,error:accountError}=await admin.auth.admin.getUserById(userId);
  if(accountError||!account.user)return Response.json({error:'Administrator login not found.'},{status:404});
  const original=account.user;
  const {error:authUpdateError}=await admin.auth.admin.updateUserById(userId,{user_metadata:{...original.user_metadata,name},...(email!==original.email?{email,email_confirm:true}:{})});
  if(authUpdateError)return Response.json({error:authUpdateError.message},{status:400});
  const {data:updated,error:memberUpdateError}=await admin.from('memberships').update({name,email}).eq('school_id',schoolId).eq('user_id',userId).eq('role','admin').eq('name',member.name).eq('email',member.email).select('user_id').maybeSingle();
  if(memberUpdateError||!updated){
   const {error:rollbackError}=await admin.auth.admin.updateUserById(userId,{user_metadata:original.user_metadata,...(original.email&&email!==original.email?{email:original.email,email_confirm:!!original.email_confirmed_at}:{})});
   return Response.json({error:rollbackError?'The login changed but the school profile could not be saved. Contact support to reconcile the account.':memberUpdateError?.message||'Administrator changed. Refresh and try again.'},{status:409});
  }
  await admin.from('audit_log').insert({school_id:schoolId,actor:user.id,operation:'platform_update_administrator',details:{user_id:userId,name,email}});
  return Response.json({ok:true});
 }
 return Response.json({error:'Unknown update.'},{status:400});
}
