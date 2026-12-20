import {readFileSync} from "node:fs";
import {isIP} from "node:net";
import {preview} from "vite";

const [host,cert,key] = process.argv.slice(2);
if (!isIP(host) || !cert || !key) {
  throw Error("Supply a local IP address and paths to the trusted certificate and private key.");
}
const server = await preview({
  preview:{host,port:4443,strictPort:true,https:{cert:readFileSync(cert),key:readFileSync(key)}}
});
if (process.argv.includes("--check")) {
  const {get} = await import("node:https");
  const {readdirSync} = await import("node:fs");
  const {default:assert} = await import("node:assert/strict");
  try {
    const wasm=readdirSync("dist/assets").find(name=>name.endsWith(".wasm"));
    for (const path of ["/","/sw.js","/manifest.webmanifest","/models/aodnet.onnx","/assets/"+wasm]){
      const response = await new Promise((resolve,reject)=>{
        get({host,port:4443,path,ca:readFileSync(cert)},resolve).on("error",reject);
      });
      response.resume();
      assert.equal(response.statusCode,200);
      assert.equal(response.headers["cross-origin-embedder-policy"],"require-corp");
      assert.equal(response.headers["cross-origin-opener-policy"],"same-origin");
      assert.equal(response.headers["permissions-policy"],"camera=(self), microphone=(self), geolocation=()");
      assert.equal(response.headers["x-content-type-options"],"nosniff");
      assert.equal(response.headers["referrer-policy"],"strict-origin-when-cross-origin");
      if(path.endsWith(".wasm"))assert.match(response.headers["content-type"],/application\/wasm/);
      console.log(response.statusCode,path,response.headers["content-type"]);
    }
  } finally {server.httpServer.close()}
} else server.printUrls();
