import assert from 'node:assert/strict';
import { Builder, By, until } from 'selenium-webdriver';
import chrome from 'selenium-webdriver/chrome.js';

const BASE_URL = 'http://127.0.0.1:5173';
const CHROME = '/data/data/com.termux/files/usr/bin/chromium-browser';
const CHROMEDRIVER = '/data/data/com.termux/files/usr/bin/chromedriver';

const options = new chrome.Options();
options.setChromeBinaryPath(CHROME);
options.addArguments(
  '--headless=new',
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--disable-gpu',
  '--disable-background-networking',
  '--no-first-run'
);

const service = new chrome.ServiceBuilder(CHROMEDRIVER);
let driver;

async function verifyRetiredProductApi(storefront) {
  const response = await fetch(
    `${BASE_URL}/api/products?storefront=${encodeURIComponent(storefront)}`
  );
  const payload = await response.json();

  assert.equal(response.status, 410, `${storefront} legacy product API must be retired`);
  assert.match(payload.error, /provider storefront product catalogue is retired/i);
  console.log(`PASS: ${storefront} legacy product API returns HTTP 410`);
}

async function verifyServicesRoute(storefront) {
  await driver.get(`${BASE_URL}/${storefront}/catalog`);

  await driver.wait(
    until.urlContains(`/${storefront}/services`),
    15000,
    `${storefront} legacy catalogue did not redirect to services`
  );

  await driver.wait(
    until.elementLocated(By.xpath("//*[contains(normalize-space(.), 'Service catalogue coming soon')]")),
    15000,
    `${storefront} service catalogue state did not render`
  );

  const body = await driver.findElement(By.css('body')).getText();
  assert.match(body, /Provider services/i);
  assert.match(body, /Published services, details and booking options will appear here/i);
  assert.doesNotMatch(body, /Newly Added/i);

  console.log(`PASS: ${storefront} storefront presents service discovery, not a product catalogue`);
}

async function run() {
  await verifyRetiredProductApi('yotaabo');
  await verifyRetiredProductApi('poshies');

  await verifyServicesRoute('yotaabo');
  await verifyServicesRoute('poshies');

  console.log('\\nALL PROVIDER STOREFRONT TRANSITION CHECKS PASSED');
}

try {
  driver = await new Builder()
    .forBrowser('chrome')
    .setChromeOptions(options)
    .setChromeService(service)
    .build();

  await driver.manage().setTimeouts({
    implicit: 0,
    pageLoad: 45000,
    script: 15000,
  });

  await driver.manage().window().setRect({
    width: 1365,
    height: 900,
    x: 0,
    y: 0,
  });

  await run();
} catch (error) {
  console.error('\\nPROVIDER STOREFRONT TRANSITION E2E FAILED');
  console.error(error.stack || error.message);
  process.exitCode = 1;
} finally {
  if (driver) await driver.quit();
}
