import {createHmac,randomBytes,randomInt} from "node:crypto";
import {writeFileSync,existsSync} from "node:fs";
import {createInterface} from "node:readline/promises";

const dest=new URL("../.dev.vars.kv",import.meta.url);
if(existsSync(dest))throw Error("Credential file already exists. Keep it safe; to rotate, move it to a secure location first and rerun.");
const cli=createInterface({input:process.stdin,output:process.stdout});
let email;
try{email=(await cli.question("Approved administrator email: ")).trim().toLowerCase();}
finally{cli.close();}
if(!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email||""))throw Error("Enter a valid email address.");
const password=randomInt(0,10_000_000_000).toString().padStart(10,"0");
const key=randomBytes(32);
const verifier=createHmac("sha256",key).update("cms-password:"+password).digest("base64url");
writeFileSync(dest,`CMS_ADMIN_EMAIL=${email}\nCMS_AUTH_KEY=${key.toString("base64url")}\nCMS_PASSWORD_VERIFIER=${verifier}\n`,{flag:"wx",mode:0o600});
console.log("\nYour randomly generated 10-digit website password: "+password);
console.log("Save it in your password manager now. It is not stored in the file.");
console.log("Created ignored .dev.vars.kv with the email, secret key and verifier. Do not share or commit this file.");
