// The archived comparison builds still use Adjust.
export const state=(page,text=/AI (enhancement )?active/i)=>page.locator(".processor-state").filter({hasText:text});
export const button=(page,name)=>page.getByRole("button",{name,exact:true});
export async function openSettings(page,group="Performance"){
  if(!await button(page,"Settings").count()){
    await page.getByText("Adjust",{exact:true}).click();
    return;
  }
  await button(page,"Settings").click();
  await expand(page,group);
}
async function expand(page,group){
  const summary=page.locator("dialog[open] summary").filter({hasText:group});
  if(!await summary.evaluate(el=>el.parentElement.open))await summary.click();
}
export async function closeSettings(page){
  if(await page.locator("dialog[open]").count())await button(page,"Close settings").click();
  else await page.getByText("Adjust",{exact:true}).click();
}
export async function disableAI(page){
  if(await page.locator("dialog[open]").count()){
    await expand(page,"Enhancement");
    await page.getByRole("switch",{name:"AI enhancement"}).click();
  }else await page.getByText("AI on",{exact:true}).click();
}
