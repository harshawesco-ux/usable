import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const schema=readFileSync(new URL("../prisma/schema.prisma",import.meta.url),"utf8");
test("organization membership uses composite tenant membership key",()=>assert.match(schema,/@@id\(\[userId,organizationId\]\)/));
test("projects are scoped to an organization",()=>assert.match(schema,/model Project \{[\s\S]*?organizationId String/));
test("participant consent is modeled explicitly",()=>assert.match(schema,/consentedAt DateTime\?/));
