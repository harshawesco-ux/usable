import { auth } from "@/auth";
import { db } from "@/lib/db";
import { organizationInput } from "@/lib/validation";
import { NextResponse } from "next/server";
export async function GET() {
 const session = await auth();
 if (!session?.user?.email) return NextResponse.json({error:"Unauthorized"},{status:401});
 const user = await db.user.findUnique({where:{email:session.user.email}});
 if (!user) return NextResponse.json({error:"Unauthorized"},{status:401});
 const organizations = await db.organization.findMany({where:{members:{some:{userId:user.id}}},orderBy:{createdAt:"desc"}});
 return NextResponse.json({organizations});
}
export async function POST(request:Request) {
 const session = await auth();
 if (!session?.user?.email) return NextResponse.json({error:"Unauthorized"},{status:401});
 const user = await db.user.findUnique({where:{email:session.user.email}});
 if (!user) return NextResponse.json({error:"Unauthorized"},{status:401});
 let body:unknown;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid JSON"},{status:400})}
 const parsed=organizationInput.safeParse(body);
 if(!parsed.success)return NextResponse.json({error:"Invalid organization name"},{status:400});
 const organization=await db.organization.create({data:{name:parsed.data.name,members:{create:{userId:user.id,role:"OWNER"}}}});
 return NextResponse.json({organization},{status:201});
}
