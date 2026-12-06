import { chromium } from 'playwright';
import { createApp } from '../../backend/src/app.js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { DatabaseSync } from 'node:sqlite';

const {app,db}=createApp({databasePath:':memory:'});
const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
const base='http://127.0.0.1:'+server.address().port;
const reviewDirectory=fileURLToPath(new URL('../../../others/.impeccable/review/',import.meta.url));
const resultsDirectory=fileURLToPath(new URL('../test-results/',import.meta.url));
mkdirSync(reviewDirectory,{recursive:true});mkdirSync(resultsDirectory,{recursive:true});
let browser;const errors=[],checks=[];
try {
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu']});
  const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  const dialog=page.getByRole('dialog');
  async function capture(name) {
    if(process.env.SKIP_CAPTURES)return;
    const dismiss=page.getByRole('button',{name:'Dismiss notification'});
    if(await dismiss.count()) {
      if(await dialog.count())await page.locator('.toast').waitFor({state:'hidden',timeout:7000});
      else await dismiss.click();
    }
    await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:join(reviewDirectory,name+'.png'),fullPage:(await dialog.count())===0});
  }
  async function navigate(route){await page.goto(base+'/#'+route);await page.getByRole('heading',{level:1}).waitFor();await page.evaluate(()=>document.fonts.ready);}
  async function saved(text){await page.getByRole('status').filter({hasText:text}).waitFor();}
  await page.goto(base);await page.getByRole('heading',{name:'Admin sign in'}).waitFor();
  assert.equal(await page.locator('.role-switch').count(),0);await capture('login-desktop');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByRole('heading',{name:'Inventory',exact:true}).waitFor();
  assert.equal(await page.locator('.sidebar a').count(),3);
  for(const route of ['inventory','movements','settings']) {
    await navigate(route);await capture(route+'-desktop');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),route+' desktop page overflows');
  }
  assert.equal(await page.getByRole('button',{name:'Add account'}).count(),0);
  assert.equal(await page.getByText('Team accounts',{exact:true}).count(),0);
  for(const oldRoute of ['overview','reports','suppliers']) {
    await navigate(oldRoute);await page.getByRole('heading',{name:'Inventory',exact:true}).waitFor();
  }
  checks.push('One admin login, Inventory as the starting page, three routes, and no account or role management.');
  await navigate('inventory');
  await page.getByRole('textbox',{name:'Search materials'}).fill('no-such-material-zzzz');await page.getByRole('heading',{name:'No materials found'}).waitFor();await capture('inventory-empty');
  await page.getByRole('button',{name:'Clear search'}).click();await page.getByRole('combobox',{name:'Filter category'}).selectOption('Fabrics');
  assert.equal(await page.locator('.inventory-table tbody tr').count(),8);
  await page.getByRole('combobox',{name:'Filter category'}).selectOption('');
  const workspace=await (await context.request.get(base+'/api/workspace')).json();
  const supplierId=String(workspace.suppliers[0].id);
  await page.getByRole('combobox',{name:'Filter supplier'}).selectOption(supplierId);
  assert.equal(await page.locator('.inventory-table tbody tr').count(),Math.min(10,workspace.items.filter(i=>String(i.supplierId)===supplierId).length));
  await page.getByRole('combobox',{name:'Filter supplier'}).selectOption('');
  await page.getByRole('textbox',{name:'Search materials'}).fill('  FAB-001  ');
  assert.equal(await page.locator('.inventory-table tbody tr').count(),1);
  await page.getByRole('button',{name:'Clear search'}).click();
  await page.getByRole('button',{name:'Low stock',exact:false}).click();assert.equal(await page.locator('.inventory-table tbody tr').count(),7);
  await page.getByRole('button',{name:'Out of stock',exact:false}).click();assert.equal(await page.locator('.inventory-table tbody tr').count(),2);
  await page.getByRole('button',{name:'All materials',exact:false}).click();
  await page.getByRole('button',{name:'Next page'}).click();assert.match(await page.locator('.pagination').innerText(),/Page 2/);await page.getByRole('button',{name:'Previous page'}).click();
  await page.getByRole('button',{name:'On hand'}).click();await page.getByRole('button',{name:'On hand'}).click();
  checks.push('Inventory search, empty state, category and low-stock filters, sorting, and pagination.');
  await page.getByRole('textbox',{name:'Search materials'}).fill('QA-REFRESH-001');
  await page.getByRole('heading',{name:'No materials found'}).waitFor();
  assert.equal((await context.request.post(base+'/api/items',{data:{sku:'QA-REFRESH-001',name:'Refresh check linen',category:'Fabrics',unit:'meter',quantity:0,reorderLevel:1,unitCost:0}})).status(),201);
  await page.getByRole('button',{name:'Refresh inventory'}).click();await page.getByRole('button',{name:'Refresh check linen',exact:true}).waitFor();
  assert.equal(await page.getByRole('textbox',{name:'Search materials'}).inputValue(),'QA-REFRESH-001');
  await page.getByRole('button',{name:'Clear search'}).click();
  await page.getByRole('button',{name:'Add material',exact:true}).click();
  await dialog.getByLabel('Material name',{exact:true}).fill('Unsaved material');
  page.once('dialog',confirmation=>confirmation.dismiss());await dialog.getByRole('button',{name:'Close panel'}).click();
  assert.equal(await dialog.getByLabel('Material name',{exact:true}).inputValue(),'Unsaved material');
  page.once('dialog',confirmation=>confirmation.accept());await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.equal(await dialog.count(),0);assert.equal(db.prepare("SELECT COUNT(*) AS n FROM items WHERE name='Unsaved material'").get().n,0);
  await page.getByRole('button',{name:'Add material',exact:true}).click();
  assert.equal(await dialog.locator('details[open]').count(),0);
  await dialog.getByLabel('Material name',{exact:true}).fill('Browser test linen');await dialog.getByLabel('SKU / material code').fill('QA-FAB-001');await dialog.getByLabel('Opening quantity').fill('10.5');
  await dialog.getByRole('button',{name:'Add material',exact:true}).click();await saved('Material added');
  await page.getByRole('textbox',{name:'Search materials'}).fill('QA-FAB-001');await page.getByRole('button',{name:'Browser test linen',exact:true}).click();
  await dialog.getByRole('button',{name:'Stock out',exact:true}).click();await dialog.getByLabel('Quantity to take out').fill('1.25');
  assert.match(await page.locator('.balance-preview').innerText(),/9.25/);await capture('movement-desktop');
  await dialog.getByRole('button',{name:'Save stock out',exact:true}).click();await saved('Stock issued');assert.match(await page.locator('.quantity-cell').innerText(),/9.25/);
  await page.reload();await page.getByRole('textbox',{name:'Search materials'}).fill('QA-FAB-001');assert.match(await page.locator('.quantity-cell').innerText(),/9.25/);
  await page.getByRole('button',{name:'Browser test linen',exact:true}).click();await dialog.getByRole('button',{name:'Stock in',exact:true}).click();await dialog.getByLabel('Quantity to add').fill('0.125');
  await dialog.getByRole('button',{name:'Save stock in'}).click();await saved('Stock received');assert.match(await page.locator('.quantity-cell').innerText(),/9.375/);
  await page.getByRole('button',{name:'Browser test linen',exact:true}).click();await dialog.getByRole('button',{name:'Stock out',exact:true}).click();await dialog.getByLabel('Quantity to take out').fill('100');
  assert.match(await page.locator('.balance-preview').innerText(),/Not enough stock/);await dialog.getByRole('button',{name:'Save stock out'}).click();await dialog.getByRole('alert').filter({hasText:'Not enough stock'}).waitFor();page.once('dialog',confirmation=>confirmation.accept());await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Browser test linen',exact:true}).click();await dialog.getByRole('button',{name:'Correct count'}).click();
  await dialog.getByLabel('Actual stock count').fill('8.25');await dialog.getByLabel('Reason for correction').fill('Physical stock check');await dialog.getByRole('button',{name:'Correct count'}).click();await saved('Stock count corrected');assert.match(await page.locator('.quantity-cell').innerText(),/8.25/);
  checks.push('Minimal material form, fractional stock in/out without required notes, persistence, overdraft rejection, and count correction.');
  await page.getByRole('button',{name:'Browser test linen',exact:true}).click();await dialog.getByRole('link',{name:'View full stock history'}).click();
  await page.getByRole('heading',{name:'Stock history',exact:true}).waitFor();
  const historyId=String(db.prepare("SELECT id FROM items WHERE sku='QA-FAB-001'").get().id);
  assert.equal(await page.getByRole('combobox',{name:'Filter history material'}).inputValue(),historyId);
  assert.equal(await page.locator('tbody tr').count(),4);await page.reload();
  assert.equal(await page.getByRole('combobox',{name:'Filter history material'}).inputValue(),historyId);
  await navigate('inventory');await page.getByRole('textbox',{name:'Search materials'}).fill('QA-FAB-001');
  await page.getByRole('button',{name:'Browser test linen',exact:true}).click();await dialog.getByRole('button',{name:'Edit material',exact:true}).click();
  await dialog.getByText('More details (optional)',{exact:true}).click();await dialog.getByLabel('Color / variant').fill('Natural');await dialog.getByLabel('Unit cost').fill('150.25');await dialog.getByRole('button',{name:'Save material'}).click();await saved('Material details updated');
  await page.getByRole('button',{name:'Browser test linen',exact:true}).click();await dialog.getByRole('button',{name:'Edit material',exact:true}).click();
  await dialog.getByLabel('Material name',{exact:true}).fill('Browser test linen edited');await dialog.getByRole('button',{name:'Save material'}).click();await saved('Material details updated');
  assert.equal(db.prepare("SELECT cost_cents FROM items WHERE sku='QA-FAB-001'").get().cost_cents,15025);
  await page.getByRole('button',{name:'Browser test linen edited',exact:true}).click();await dialog.getByRole('button',{name:'Add variant',exact:true}).click();
  await dialog.getByRole('heading',{name:'Add variant',exact:true}).waitFor();
  assert.equal(await dialog.getByLabel('SKU / material code').inputValue(),'');assert.equal(await dialog.getByLabel('Opening quantity').inputValue(),'0');
  assert.equal(await dialog.getByLabel('Material name',{exact:true}).inputValue(),'Browser test linen edited');
  await dialog.getByLabel('SKU / material code').fill('QA-VARIANT-001');await dialog.getByLabel('Material name',{exact:true}).fill('Browser variant linen');
  await dialog.getByText('More details (optional)',{exact:true}).click();assert.equal(await dialog.getByLabel('Unit cost').inputValue(),'150.25');
  await dialog.getByLabel('Color / variant').fill('Moss');await capture('variant-desktop');
  await dialog.getByRole('button',{name:'Add variant',exact:true}).click();await saved('Material added');
  const variant=db.prepare("SELECT * FROM items WHERE sku='QA-VARIANT-001'").get();assert.equal(variant.quantity_milli,0);assert.equal(variant.color,'Moss');
  assert.equal(db.prepare("SELECT quantity_milli FROM items WHERE sku='QA-FAB-001'").get().quantity_milli,8250);
  await navigate('settings');await page.getByLabel('Display name').fill('Inventory admin');await page.getByRole('button',{name:'Save changes'}).click();await saved('Admin name updated');
  await page.locator('.supplier-settings summary').click();await page.getByRole('button',{name:'Add supplier'}).click();await dialog.getByLabel('Supplier name').fill('Browser test supplier');await dialog.getByLabel('Contact person').fill('QA contact');await dialog.getByRole('button',{name:'Add supplier'}).click();await saved('Supplier added');
  checks.push('Optional material fields persist through edits; admin profile and optional suppliers work.');
  await page.locator('.backup-settings summary').click();
  const [backupDownload]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download backup',exact:true}).click()]);
  assert.match(backupDownload.suggestedFilename(),/^jessy-apparel-backup-\d{4}-\d{2}-\d{2}\.sqlite$/);
  const backupDb=new DatabaseSync(await backupDownload.path(),{readOnly:true});
  try {assert.equal(backupDb.prepare('PRAGMA integrity_check').get().integrity_check,'ok');assert.equal(backupDb.prepare('SELECT COUNT(*) AS n FROM items').get().n,db.prepare('SELECT COUNT(*) AS n FROM items').get().n);}
  finally {backupDb.close();}
  checks.push('Authenticated database backup downloads open as valid SQLite snapshots.');
  await navigate('inventory');await page.locator('.excel-tools summary').click();await page.getByRole('button',{name:'Import',exact:true}).click();
  const [templateDownload]=await Promise.all([page.waitForEvent('download'),dialog.getByRole('button',{name:'Download Excel template'}).click()]);await templateDownload.saveAs(join(resultsDirectory,'import-template.xlsx'));
  const book=new ExcelJS.Workbook();await book.xlsx.readFile(join(resultsDirectory,'import-template.xlsx'));book.getWorksheet('Inventory').getCell('A2').value='QA-IMPORT-001';book.getWorksheet('Inventory').getCell('B2').value='Browser imported cotton';
  await dialog.getByLabel('Choose Excel workbook').setInputFiles({name:'import.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from(await book.xlsx.writeBuffer())});await dialog.getByRole('button',{name:'Preview workbook'}).click();await dialog.getByRole('heading',{name:'1 valid material',exact:true}).waitFor();
  await dialog.getByRole('button',{name:'Import 1 materials'}).click();await saved('1 materials imported');
  const [inventoryDownload]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export',exact:true}).click()]);assert.match(inventoryDownload.suggestedFilename(),/inventory.xlsx/);
  await page.getByRole('button',{name:'Clear search'}).click();
  const [restockDownload]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Restock list',exact:true}).click()]);assert.equal(restockDownload.suggestedFilename(),'jessy-apparel-restock.xlsx');
  const restockBook=new ExcelJS.Workbook();await restockBook.xlsx.readFile(await restockDownload.path());assert(restockBook.getWorksheet('Restock list').rowCount>1);
  await navigate('movements');
  await page.locator('.history-filter-options summary').click();
  await page.getByLabel('From date').fill('2100-01-01');await page.getByLabel('To date').fill('2000-01-01');
  await page.getByRole('alert').filter({hasText:'Choose an end date'}).waitFor();assert(await page.getByRole('button',{name:'Export history'}).isDisabled());
  await page.locator('.table-context').getByRole('button',{name:'Clear filters'}).click();
  await page.getByRole('textbox',{name:'Search movements'}).fill('  QA-FAB-001  ');
  await page.getByRole('combobox',{name:'Movement type'}).selectOption('issue');
  await page.getByLabel('From date').fill('2000-01-01');await page.getByLabel('To date').fill('2099-12-31');
  await capture('history-filtered-desktop');
  const [historyDownload]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export history'}).click()]);assert.match(historyDownload.suggestedFilename(),/movements.xlsx/);
  const historyBook=new ExcelJS.Workbook();await historyBook.xlsx.readFile(await historyDownload.path());
  const ledger=historyBook.getWorksheet('Stock movements');assert.equal(ledger.rowCount,2);assert.equal(ledger.getCell('B2').value,'QA-FAB-001');assert.equal(ledger.getCell('D2').value,'issue');
  checks.push('Optional Excel template, import preview/confirmation, inventory export, and stock history export.');
  // Only the isolated in-memory QA database is cleaned.
  db.prepare("DELETE FROM movements WHERE item_id IN (SELECT id FROM items WHERE sku LIKE 'QA-%')").run();
  db.prepare("DELETE FROM items WHERE sku LIKE 'QA-%'").run();db.prepare("DELETE FROM suppliers WHERE name='Browser test supplier'").run();
  await page.reload();await page.getByRole('heading',{level:1}).waitFor();
  await page.setViewportSize({width:390,height:844});
  for(const route of ['inventory','movements','settings']) {
    await navigate(route);await capture(route+'-mobile');
    if(route==='inventory') { await page.locator('.excel-tools summary').click();await capture('inventory-tools-mobile'); }
    if(route==='movements') { await page.locator('.history-filter-options summary').click();await page.getByLabel('From date').fill('2000-01-01');await capture('history-filters-mobile'); }
    if(route==='settings') { await page.locator('.backup-settings summary').click();await capture('backup-mobile'); }
    if(route==='inventory')assert(await page.locator('.quantity-cell').first().evaluate(el=>el.getBoundingClientRect().right<=innerWidth),'Mobile stock balance must be visible without scrolling');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),route+' mobile page overflows');
  }
  await page.getByRole('button',{name:'Open navigation'}).click();await page.getByRole('navigation').getByRole('link',{name:'Inventory',exact:true}).click();
  assert(!(await page.locator('.sidebar').getAttribute('class')).includes('is-open'));
  await page.getByRole('button',{name:'Add material',exact:true}).click();await capture('material-mobile');await page.keyboard.press('Escape');assert.equal(await dialog.count(),0);
  for(const route of ['inventory','movements','settings']) {
    await page.setViewportSize({width:320,height:700});await navigate(route);
    if(route==='inventory')await page.locator('.excel-tools summary').click();
    if(route==='movements')await page.locator('.history-filter-options summary').click();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),route+' narrow mobile page overflows');
  }
  await page.setViewportSize({width:390,height:844});
  checks.push('Desktop, 390px and 320px mobile routes: no page overflow; mobile navigation and Escape dismissal work.');
  await page.getByRole('button',{name:'Open navigation'}).click();await page.getByRole('button',{name:'Sign out'}).click();await page.getByRole('heading',{name:'Admin sign in'}).waitFor();await capture('login-mobile');
  await page.getByLabel('Email address').fill('staff@threadstock.local');await page.getByLabel('Password',{exact:true}).fill('Staff123!');await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByRole('alert').waitFor();
  await page.getByLabel('Email address').fill('admin@threadstock.local');await page.getByLabel('Password',{exact:true}).fill('Admin123!');await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByRole('heading',{name:'Inventory',exact:true}).waitFor();
  assert.equal((await context.request.post(base+'/api/users',{data:{name:'Extra admin',email:'extra@example.com',password:'Password123!',role:'admin'}})).status(),404);
  checks.push('Staff credentials fail; admin can sign back in; account creation endpoint is unavailable.');
  await page.setViewportSize({width:1440,height:1000});await navigate('inventory');await page.locator('.excel-tools summary').click();
  db.prepare('DELETE FROM sessions').run();
  await page.getByRole('button',{name:'Export',exact:true}).click();await page.getByRole('heading',{name:'Admin sign in'}).waitFor();
  await page.getByRole('status').filter({hasText:'Your session has ended'}).waitFor();
  await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByRole('heading',{name:'Inventory',exact:true}).waitFor();
  checks.push('Expired Excel downloads return to sign-in with a clear recovery message.');
  assert.deepEqual(errors,[]);checks.push('No browser JavaScript errors.');
  writeFileSync(join(reviewDirectory,'browser-results.json'),JSON.stringify({checks,errors},null,2));
  console.log(checks.map(s=>'PASS '+s).join('\n'));
} finally {if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));db.close();}
