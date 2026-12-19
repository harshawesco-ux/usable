import {NextRequest,NextResponse} from "next/server";
import {serverSupabase} from "@/lib/supabase-server";
export async function GET(request:NextRequest){
 const code=request.nextUrl.searchParams.get("code");
 const next=NextResponse.redirect(new URL("/dashboard",request.url));
 if(!code)return NextResponse.redirect(new URL("/login?error=missing_code",request.url));
 const supabase=await serverSupabase();
 const {error}=await supabase.auth.exchangeCodeForSession(code);
 if(error)return NextResponse.redirect(new URL("/login?error=callback_failed",request.url));
 return next;
}
