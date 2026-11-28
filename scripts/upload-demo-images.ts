import { createHash } from "crypto";
import { readFileSync, readdirSync } from "fs";

const CLOUD = "ishwar007";
const KEY = "151261912866669";
const SECRET = "dMDzWPaai8BxnWCUD9KJP8VNy_I";

async function upload(path: string, publicId: string) {
  const timestamp = Math.floor(Date.now() / 1000);
  const toSign = `public_id=${publicId}&timestamp=${timestamp}`;
  const signature = createHash("sha1").update(toSign + SECRET).digest("hex");
  const form = new FormData();
  form.append("file", new Blob([readFileSync(path)]), publicId.split("/").pop() + ".png");
  form.append("public_id", publicId);
  form.append("api_key", KEY);
  form.append("timestamp", String(timestamp));
  form.append("signature", signature);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/image/upload`, { method: "POST", body: form });
  const json: any = await res.json();
  if (!res.ok) throw new Error(`${publicId}: ${JSON.stringify(json)}`);
  // verify the .jpg delivery URL works
  const jpg = `https://res.cloudinary.com/${CLOUD}/image/upload/${publicId}.jpg`;
  const check = await fetch(jpg, { method: "HEAD" });
  console.log(`${publicId} -> ${check.status}`);
}

const files = readdirSync("/tmp/demoimg").filter((f) => f.endsWith(".png"));
for (const f of files) {
  await upload(`/tmp/demoimg/${f}`, `decpm/demo/${f.replace(".png", "")}`);
}
console.log("DONE");
