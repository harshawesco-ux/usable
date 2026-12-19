import {serverSupabase} from "@/lib/supabase-server";
import {redirect} from "next/navigation";
import Workspace from "./workspace";
export default async function Dashboard(){const sb=await serverSupabase();const {data:{user}}=await sb.auth.getUser();if(!user)redirect("/login");return <Workspace email={user.email??"Researcher"}/>}
