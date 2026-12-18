import { auth,isSignInConfigured,signOut } from "@/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import Workspace from "./workspace";
export default async function Dashboard(){
 await connection();
 if(!isSignInConfigured())redirect("/login");
 const session=await auth();if(!session?.user?.email)redirect("/login");
 const user=await db.user.findUnique({where:{email:session.user.email},select:{id:true}});if(!user)redirect("/login");
 const organizations=await db.organization.findMany({where:{members:{some:{userId:user.id}}},select:{id:true,name:true},orderBy:{createdAt:"desc"}});
 const projects=await db.project.findMany({where:{organization:{members:{some:{userId:user.id}}}},select:{id:true,name:true,description:true,organizationId:true,createdAt:true,_count:{select:{studies:true}}},orderBy:{createdAt:"desc"}});
 return <div className="dashboard"><aside className="sidebar"><a className="logo" href="/">usable<span>.</span></a><div className="sideheading">WORKSPACE</div><a className="sidelink active" href="/dashboard">◈ &nbsp; Overview</a><div className="sidelink muted">▤ &nbsp; Studies <span>soon</span></div><div className="sidelink muted">◷ &nbsp; Sessions <span>soon</span></div><div className="sidelink muted">▥ &nbsp; Analytics <span>soon</span></div><div className="sidebottom"><div className="userlabel">{session.user.name||session.user.email}</div><form action={async()=>{"use server";await signOut({redirectTo:"/"})}}><button className="textbutton">Sign out</button></form></div></aside><main className="workspace"><Workspace initialOrganizations={organizations} initialProjects={projects.map(x=>({...x,createdAt:x.createdAt.toISOString()}))}/></main></div>
}
