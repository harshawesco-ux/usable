import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const sql=readFileSync(new URL("../sql/001_initial.sql",import.meta.url),"utf8");
const pkg=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8"));
test("Supabase auth dependencies included",()=>assert.ok(pkg.dependencies["@supabase/ssr"]));
test("RLS enabled on tenant tables",()=>{for(const table of ["organizations","memberships","projects"])assert.ok(sql.includes(`alter table public.${table} enable row level security`))});
test("organization creation requires authenticated user",()=>assert.match(sql,/if auth.uid\(\) is null/));
