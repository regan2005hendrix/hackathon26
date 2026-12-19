import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import sharp from 'sharp';
import { authOptions } from '../../../lib/auth-options';
import { db } from '../../../lib/db';
export const runtime='nodejs';
export const dynamic='force-dynamic';
async function account(){return (await getServerSession(authOptions))?.user?.id;}
export async function GET(){
  const id=await account();if(!id)return NextResponse.json({error:'Sign in required.'},{status:401});
  const {rows}=await db().query<{email:string;display_name:string|null;profile_image:string|null}>('select email,display_name,profile_image from recruiter_users where id=$1',[id]);
  if(!rows[0])return NextResponse.json({error:'Account not found.'},{status:404});
  return NextResponse.json({email:rows[0].email,name:rows[0].display_name||'',image:rows[0].profile_image||''});
}
export async function PATCH(request:NextRequest){
  const id=await account();if(!id)return NextResponse.json({error:'Sign in required.'},{status:401});
  let body:unknown;try{body=await request.json();}catch{return NextResponse.json({error:'Invalid request.'},{status:400});}
  if(!body||typeof body!=='object'||!('name' in body)||typeof body.name!=='string'||body.name.trim().length<2||body.name.trim().length>80)return NextResponse.json({error:'Name must be 2–80 characters.'},{status:400});
  const name=body.name.trim();await db().query('update recruiter_users set display_name=$1 where id=$2',[name,id]);
  return NextResponse.json({ok:true,name});
}
export async function POST(request:NextRequest){
  const id=await account();if(!id)return NextResponse.json({error:'Sign in required.'},{status:401});
  const form=await request.formData();const file=form.get('image');
  if(!(file instanceof File)||file.size>2*1024*1024||file.size<20)return NextResponse.json({error:'Choose an image under 2 MB.'},{status:400});
  const bytes=Buffer.from(await file.arrayBuffer());
  const type=await sharp(bytes).metadata().then(meta=>meta.format).catch(()=>null);
  if(!['jpeg','png','webp'].includes(type||''))return NextResponse.json({error:'Choose a JPG, PNG, or WebP image.'},{status:400});
  let output:Buffer;
  try{output=await sharp(bytes,{limitInputPixels:20_000_000}).rotate().resize(256,256,{fit:'cover'}).webp({quality:80}).toBuffer();}
  catch{return NextResponse.json({error:'Could not process this image.'},{status:400});}
  const image=`data:image/webp;base64,${output.toString('base64')}`;
  await db().query('update recruiter_users set profile_image=$1 where id=$2',[image,id]);
  return NextResponse.json({ok:true,image});
}
