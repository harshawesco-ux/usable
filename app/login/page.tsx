"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {browserSupabase} from "@/lib/supabase-browser";
type Mode="signin"|"signup"|"reset";
export default function Login(){
 const [mode,setMode]=useState<Mode>("signin"),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const router=useRouter();
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setMessage("");try{
 const sb=browserSupabase();
 if(mode==="reset"){const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:`${window.location.origin}/auth/callback`});if(error)throw error;setMessage("If this address is registered, a reset email will be sent.");return}
 if(mode==="signup"){const {data,error}=await sb.auth.signUp({email,password,emailRedirectTo:`${window.location.origin}/auth/callback`});if(error)throw error;if(data.session){router.replace("/dashboard");router.refresh()}else setMessage("Check your email to confirm your account.");return}
 const {error}=await sb.auth.signInWithPassword({email,password});if(error)throw error;router.replace("/dashboard");router.refresh();
 }catch(err){setMessage(err instanceof Error?err.message:"Unable to continue")}finally{setBusy(false)}}
 return <main className="authwrap"><section className="authpanel"><a href="/" className="authbrand"><span className="brandtext">Wesco</span><span> / Usable</span></a><p className="eyebrow">RESEARCH WORKSPACE</p><h1>{mode==="signin"?"Welcome back":mode==="signup"?"Create an account":"Reset your password"}</h1><p className="sub">{mode==="signin"?"Sign in to continue your research.":mode==="signup"?"Get started with your research workspace.":"We'll email you a password reset link."}</p><form onSubmit={submit}><label htmlFor="email">Work email</label><input id="email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@company.com"/>{mode!=="reset"&&<><label htmlFor="password">Password</label><input id="password" type="password" autoComplete={mode==="signup"?"new-password":"current-password"} minLength={6} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter password"/></>}{message&&<p className="feedback" role="status">{message}</p>}<button className="button full" disabled={busy} type="submit">{busy?"Please wait…":mode==="signin"?"Sign in":mode==="signup"?"Create account":"Send reset link"}</button></form><div className="authlinks">{mode!=="signin"&&<button type="button" onClick={()=>{setMode("signin");setMessage("")}}>Back to sign in</button>}{mode==="signin"&&<><button type="button" onClick={()=>{setMode("signup");setMessage("")}}>Create account</button><button type="button" onClick={()=>{setMode("reset");setMessage("")}}>Forgot password?</button></>}</div><p className="hint">GitHub sign-in can be added later without changing this UI.</p></section><aside className="authaside"><span>WESCO UX RESEARCH</span><h2>Better decisions begin with better evidence.</h2><p>Usable brings research projects, task-based testing and behavioral insights together.</p></aside></main>
}
