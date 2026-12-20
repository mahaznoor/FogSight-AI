import { button, state, openSettings, closeSettings } from "./controls.mjs";
import {chromium} from "../artifacts/node_modules/playwright-core/index.mjs";
import {preview} from "vite";
const server=await preview({preview:{host:"127.0.0.1",port:4204,strictPort:true}});
const browser=await chromium.launch({channel:"msedge",args:[
  "--use-fake-device-for-media-stream=fps=30","--use-fake-ui-for-media-stream"
]});
try {
  const page=await browser.newPage();
  await page.goto("http://127.0.0.1:4204");
  console.log(await page.evaluate(async()=>{
    const adapter=await navigator.gpu?.requestAdapter();
    return {isolated:crossOriginIsolated,adapter:!!adapter,vendor:adapter?.info.vendor,
      architecture:adapter?.info.architecture,fallback:adapter?.info.isFallbackAdapter};
  }));
  await button(page,"Start Camera").click();
  await state(page).waitFor();
  await page.waitForTimeout(6500);

  await openSettings(page);
  console.log(await page.locator("dialog[open]").innerText());
  await page.getByText("Force WASM").click();
  await closeSettings(page);
  await openSettings(page,"Developer diagnostics");
  await page.locator("details[open] bdi").filter({hasText:/WASM/}).first().waitFor();
  await closeSettings(page);
  await state(page).waitFor();
  console.log("WASM override active");
  await button(page,"Stop camera").click();
}finally{await browser.close();server.httpServer.close()}
