import assert from 'node:assert/strict';
import { Builder, By, until } from 'selenium-webdriver';
import chrome from 'selenium-webdriver/chrome.js';

const base = process.env.MARKETPLACE_UI_BASE || 'http://127.0.0.1:5173';
const binary = process.env.CHROME_BIN || '/data/data/com.termux/files/usr/bin/chromium-browser';
const driverPath = process.env.CHROMEDRIVER || '/data/data/com.termux/files/usr/bin/chromedriver';
const options = new chrome.Options();
options.setChromeBinaryPath(binary);
options.addArguments('--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-background-networking');
const service = new chrome.ServiceBuilder(driverPath);
let driver;
async function checkViewport(width,height,label){
  await driver.manage().window().setRect({width,height,x:0,y:0});
  await driver.get(base);
  await driver.wait(until.elementLocated(By.css('.kinetic-moodboard')),30000,`Moodboard did not render (${label})`);
  const tiles=await driver.findElements(By.css('.kinetic-moodboard__tile'));
  assert.ok(tiles.length>0,`Discovery tiles should exist (${label})`);
  const visible=await tiles[0].isDisplayed();
  assert.ok(visible,`First discovery tile should be visible (${label})`);
  const rect=await driver.executeScript('return document.querySelector(".kinetic-moodboard__viewport")?.getBoundingClientRect().toJSON()');
  assert.ok(rect && rect.width>0 && rect.width<=width+1,`Moodboard viewport width should fit ${label}`);
  console.log(`PASS responsive moodboard ${label}: ${width}x${height}`);
}
try{
 driver=await new Builder().forBrowser('chrome').setChromeOptions(options).setChromeService(service).build();
 await driver.manage().setTimeouts({implicit:0,pageLoad:45000,script:15000});
 await checkViewport(1365,900,'desktop');
 await checkViewport(390,844,'mobile');
 await driver.manage().window().setRect({width:1365,height:900,x:0,y:0});
 await driver.get(base);
 const firstTile=await driver.wait(until.elementLocated(By.css('.kinetic-moodboard__tile')),30000);
 await firstTile.click();
 await driver.wait(async()=> (await driver.getCurrentUrl()).includes('/discover/'),10000,'Clicking a moodboard tile should navigate to discovery');
 console.log('PASS discovery tile click/navigation');
 const buttons=await driver.findElements(By.css('button'));
 assert.ok(buttons.length>0,'Homepage should expose interactive buttons');
 const visibleEnabled=await Promise.all(buttons.map(async b=>({visible:await b.isDisplayed().catch(()=>false),enabled:await b.isEnabled().catch(()=>false)})));
 assert.ok(visibleEnabled.some(x=>x.visible&&x.enabled),'At least one visible enabled homepage button should exist');
 console.log('PASS visible enabled button interaction surface');
 console.log('MARKETPLACE UI E2E PASSED');
}catch(error){console.error('MARKETPLACE UI E2E FAILED',error.stack||error);process.exitCode=1}
finally{if(driver)await driver.quit();}
