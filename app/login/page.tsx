import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { isSignInConfigured, signIn } from "@/auth";

async function startGitHubSignIn() {
 "use server";
 if (!isSignInConfigured()) redirect("/login");

 try {
  await signIn("github", { redirectTo: "/dashboard" });
 } catch (error) {
  if (error instanceof AuthError) redirect("/login?error=SignIn");
  throw error;
 }
}

export default async function Login({
 searchParams,
}: {
 searchParams: Promise<{ error?: string | string[] }>;
}) {
 const { error } = await searchParams;
 const configured = isSignInConfigured();

 return (
  <main className="authpage">
   <div className="authcard">
    <a href="/" className="logo">usable<span>.</span></a>
    <h1>Welcome back</h1>
    <p>Sign in to your research workspace.</p>
    {configured ? (
     <>
      {error && <p role="alert">GitHub sign-in failed. Try again or ask your workspace administrator to check the sign-in setup.</p>}
      <form action={startGitHubSignIn}>
       <button className="button full" type="submit">Continue with GitHub</button>
      </form>
     </>
    ) : (
     <p>GitHub sign-in is unavailable until PostgreSQL and GitHub OAuth are configured on the server.</p>
    )}
   </div>
  </main>
 );
}
