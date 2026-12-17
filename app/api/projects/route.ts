import { auth } from "@/auth";
import { db } from "@/lib/db";
import { projectInput } from "@/lib/validation";
import { NextResponse } from "next/server";
async function currentUserId(){const session=await auth();if(!session?.user?.email)return null;const user=await db.user.findUnique({where:{email:session.user.email},select:{id:true}});return user?.id??null}
export async function GET(){
 const userId=await currentUserId();if(!userId)return NextResponse.json({error:"Unauthorized"},{status:401});
 const projects=await db.project.findMany({where:{organization:{members:{some:{userId}}}},include:{organization:{select:{name:true}},_count:{select:{studies:true}}},orderBy:{createdAt:"desc"}});
 return NextResponse.json({projects});
}
export async function POST(request:Request){
 const userId=await currentUserId();if(!userId)return NextResponse.json({error:"Unauthorized"},{status:401});
 let body:unknown;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid JSON"},{status:400})}
 const parsed=projectInput.safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid project details"},{status:400});
 const membership=await db.membership.findUnique({where:{userId_organizationId:{userId,organizationId:parsed.data.organizationId}}});
 if(!membership || membership.role==="VIEWER")return NextResponse.json({error:"Forbidden"},{status:403});
 const project=await db.project.create({data:parsed.data});
 return NextResponse.json({project},{status:201});
}
