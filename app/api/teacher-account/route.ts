import {createClient} from '@supabase/supabase-js';
export async function POST(request:Request){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const publicKey=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 const secret=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!publicKey||!secret)return Response.json({error:'Server credentials are not configured.'},{status:503});
 const token=request.headers.get('authorization')?.replace(/^Bearer /,'');
 if(!token)return Response.json({error:'Sign in first.'},{status:401});
 const scoped=createClient(url,publicKey,{global:{headers:{Authorization:`Bearer ${token}`}},auth:{persistSession:false}});
 const {data:{user},error:authError}=await scoped.auth.getUser(token);
 if(authError||!user)return Response.json({error:'Invalid session.'},{status:401});
 let input:Record<string,unknown>;
 try{input=await request.json();if(!input||typeof input!=='object')throw Error()}catch{return Response.json({error:'Invalid request.'},{status:400})}
 const {school_id,user_id,password}=input;
 if(typeof school_id!=='string'||typeof user_id!=='string'||typeof password!=='string'||password.length<6||password.length>128)return Response.json({error:'Enter a password between 6 and 128 characters.'},{status:400});
 const {data:allowed,error}=await scoped.rpc('can_reset_teacher',{p_school:school_id,p_user:user_id});
 if(error||allowed!==true)return Response.json({error:'Only administrators may reset an account belonging exclusively to their school.'},{status:403});
 const admin=createClient(url,secret,{auth:{persistSession:false}});
 const {error:resetError}=await admin.auth.admin.updateUserById(user_id,{password});
 if(resetError)return Response.json({error:resetError.message},{status:400});
 return Response.json({ok:true},{headers:{'Cache-Control':'no-store'}});
}
