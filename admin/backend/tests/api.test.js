import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ExcelJS from 'exceljs';
import { createApp } from '../src/app.js';
import { createDatabase, getItems, getMovements, hashPassword } from '../src/db.js';
import { databaseBackup } from '../src/backup.js';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';

let db,server,base,admin;
async function request(path,{body,method=body?'POST':'GET',cookie=admin,headers={}}={}) {
  const response=await fetch(`${base}/api${path}`,{method,headers:{...(cookie?{cookie}:{}),...(body&&!(body instanceof FormData)?{'Content-Type':'application/json'}:{}),...headers},...(body?{body:body instanceof FormData?body:JSON.stringify(body)}:{})});
  const data=response.headers.get('content-type')?.includes('application/json')?await response.json():Buffer.from(await response.arrayBuffer());
  return {response,status:response.status,data,cookie:response.headers.get('set-cookie')?.split(';')[0]};
}
const newItem=(overrides={})=>({sku:`TEST-${crypto.randomUUID().slice(0,8)}`,name:'Test cotton',category:'Fabrics',color:'Natural',unit:'meter',quantity:10.5,reorderLevel:5,unitCost:125.25,location:'Test shelf',supplierId:1,notes:'Integration test',...overrides});
before(async()=>{
  const result=createApp({databasePath:':memory:'});db=result.db;
  server=result.app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  base=`http://127.0.0.1:${server.address().port}`;
  admin=(await request('/auth/login',{body:{email:'admin@threadstock.local',password:'Admin123!'},cookie:null})).cookie;
});
after(async()=>{await new Promise(resolve=>server.close(resolve));db.close();});

test('authentication requires session; passwords and token hashes never leave the API',async()=>{
  assert.equal((await request('/workspace',{cookie:null})).status,401);
  assert.equal((await request('/auth/login',{body:{email:'admin@threadstock.local',password:'wrong'},cookie:null})).status,401);
  const r=await request('/workspace');assert.equal(r.status,200);assert.equal(r.data.items.length,24);assert.equal(r.data.user.email,'admin@threadstock.local');assert(!Object.hasOwn(r.data,'users'));assert(!Object.hasOwn(r.data.user,'role'));
  assert(!JSON.stringify(r.data).includes('password_hash'));assert(!JSON.stringify(r.data).includes('token_hash'));
  const login=await request('/auth/login',{body:{email:'admin@threadstock.local',password:'Admin123!'},cookie:null});
  assert.match(login.response.headers.get('set-cookie'),/HttpOnly/);assert.match(login.response.headers.get('set-cookie'),/SameSite=Strict/);
  assert.equal((await request('/auth/logout',{method:'POST',cookie:login.cookie})).status,200);
  assert.equal((await request('/auth/me',{cookie:login.cookie})).status,401);
});
test('only one admin can sign in; account creation and foreign origins are rejected',async()=>{
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get().n,1);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users WHERE active=1').get().n,1);
  for(const role of ['staff','viewer']) {
    const password=role==='staff'?'Staff123!':'Viewer123!';
    assert.equal((await request('/auth/login',{body:{email:role+'@threadstock.local',password},cookie:null})).status,401);
  }
  for(const role of ['admin','staff','viewer']) assert.equal((await request('/users',{body:{name:'Extra account',email:'extra@example.com',password:'Password123!',role}})).status,404);
  assert.equal((await request('/users')).status,404);
  assert.equal((await request('/items',{body:newItem(),headers:{origin:'https://external.example'}})).status,403);
  assert.throws(()=>db.prepare('INSERT INTO users(name,email,password_hash,role,active,created_at) VALUES(?,?,?,?,?,?)').run('Extra admin','extra@example.com',hashPassword('Password123!'),'admin',1,new Date().toISOString()),/UNIQUE/);
});
test('stock remains exact across fractional receipts/issues and rejected overdrafts',async()=>{
  const created=await request('/items',{body:newItem()});assert.equal(created.status,201);const id=created.data.id;
  for(const [type,quantity] of [['receive',0.1],['receive',0.2],['issue',0.3]]) assert.equal((await request('/movements',{body:{itemId:id,type,quantity,reference:'JOB-TEST',reason:'Fractional stock test'}})).status,201);
  let row=db.prepare('SELECT quantity_milli FROM items WHERE id=?').get(id);assert.equal(row.quantity_milli,10500);
  const count=db.prepare('SELECT COUNT(*) AS n FROM movements WHERE item_id=?').get(id).n;
  assert.equal((await request('/movements',{body:{itemId:id,type:'issue',quantity:20,reason:'Too much stock'}})).status,409);
  row=db.prepare('SELECT quantity_milli FROM items WHERE id=?').get(id);assert.equal(row.quantity_milli,10500);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM movements WHERE item_id=?').get(id).n,count);
  assert.equal((await request('/movements',{body:{itemId:id,type:'receive',quantity:0.0001,reason:'Too precise'}})).status,400);
});
test('countable stock rejects fractions; metadata cannot bypass the ledger',async()=>{
  assert.equal((await request('/items',{body:newItem({unit:'piece',quantity:1.5})})).status,400);
  const item=newItem({unit:'piece',quantity:10,reorderLevel:2});const {data:{id}}=await request('/items',{body:item});
  assert.equal((await request('/movements',{body:{itemId:id,type:'receive',quantity:0.5,reason:'Fraction not valid'}})).status,400);
  assert.equal((await request(`/items/${id}`,{method:'PATCH',body:item})).status,400);
  const {quantity,...metadata}=item;
  assert.equal((await request(`/items/${id}`,{method:'PATCH',body:{...metadata,unit:'meter'}})).status,400);
  assert.equal((await request(`/items/${id}`,{method:'PATCH',body:{...metadata,name:'Renamed material'}})).status,200);
});
test('reconciliation detects a stale count and writes a signed difference on success',async()=>{
  const {data:{id}}=await request('/items',{body:newItem()});
  assert.equal((await request('/movements',{body:{itemId:id,type:'adjust',quantity:8.25,expectedQuantity:9,reason:'Physical stock check'}})).status,409);
  assert.equal((await request('/movements',{body:{itemId:id,type:'adjust',quantity:8.25,expectedQuantity:10.5,reason:'Physical stock check'}})).status,201);
  const row=db.prepare('SELECT * FROM movements WHERE item_id=? ORDER BY id DESC LIMIT 1').get(id);
  assert.equal(row.delta_milli,-2250);assert.equal(row.before_milli,10500);assert.equal(row.after_milli,8250);
});
test('simultaneous issues cannot spend the same balance twice',async()=>{
  const {data:{id}}=await request('/items',{body:newItem({quantity:1})});
  const results=await Promise.all([1,2].map(()=>request('/movements',{body:{itemId:id,type:'issue',quantity:0.75,reason:'Concurrent tailoring orders'}})));
  assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);
  assert.equal(db.prepare('SELECT quantity_milli FROM items WHERE id=?').get(id).quantity_milli,250);
});
test('unique SKUs and supplier links are validated',async()=>{
  const item=newItem();assert.equal((await request('/items',{body:item})).status,201);assert.equal((await request('/items',{body:item})).status,409);
  assert.equal((await request('/items',{body:newItem({supplierId:999999})})).status,400);
  const supplier=await request('/suppliers',{body:{name:'Test supply',contact:'Test person',email:'test@example.com',phone:'',address:''}});assert.equal(supplier.status,201);
});
test('Excel preview is read-only and confirmation imports exact decimal values',async()=>{
  const template=await request('/import/template');assert.equal(template.status,200);
  const book=new ExcelJS.Workbook();await book.xlsx.load(template.data);
  const sheet=book.getWorksheet('Inventory');sheet.getCell('A2').value='EXCEL-TEST-001';sheet.getCell('B2').value='Imported linen';sheet.getCell('F2').value=2.125;sheet.getCell('G2').value=1;sheet.getCell('H2').value=100.25;
  const buffer=await book.xlsx.writeBuffer();
  const form=()=>{const f=new FormData();f.set('file',new Blob([buffer]),'materials.xlsx');return f;};
  const beforeCount=db.prepare('SELECT COUNT(*) AS n FROM items').get().n;
  const preview=await request('/import/preview',{body:form()});assert.equal(preview.status,200);assert.equal(preview.data.errors.length,0);assert.equal(preview.data.rows[0].quantity,2.125);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM items').get().n,beforeCount);
  const imported=await request('/import/confirm',{body:form()});assert.equal(imported.status,201);assert.equal(imported.data.count,1);
  const row=db.prepare('SELECT * FROM items WHERE sku=?').get('EXCEL-TEST-001');assert.equal(row.quantity_milli,2125);assert.equal(row.cost_cents,10025);
  assert.equal((await request('/import/confirm',{body:form()})).status,400);
  const exported=await request('/export/inventory?q=EXCEL-TEST-001');const result=new ExcelJS.Workbook();await result.xlsx.load(exported.data);assert.equal(result.getWorksheet('Inventory').getCell('F2').value,2.125);
});
test('invalid Excel rows prevent every row from importing; malformed files fail safely',async()=>{
  const template=await request('/import/template');const book=new ExcelJS.Workbook();await book.xlsx.load(template.data);const sheet=book.getWorksheet('Inventory');sheet.getCell('A2').value='EXCEL-SHOULD-NOT-SAVE';sheet.addRow(['EXCEL-INVALID','Bad item','Fabrics','','meter',-5,1,100,'','','']);
  const f=new FormData();f.set('file',new Blob([await book.xlsx.writeBuffer()]),'invalid.xlsx');assert.equal((await request('/import/confirm',{body:f})).status,400);
  assert(!db.prepare('SELECT id FROM items WHERE sku=?').get('EXCEL-SHOULD-NOT-SAVE'));
  const invalid=new FormData();invalid.set('file',new Blob(['broken workbook']),'broken.xlsx');const r=await request('/import/preview',{body:invalid});assert.equal(r.status,200);assert(r.data.errors.length>0);
});
test('database downloads require a session and contain a complete readable snapshot',async()=>{
  assert.equal((await request('/backup',{cookie:null})).status,401);
  const result=await request('/backup');assert.equal(result.status,200);
  assert.equal(result.response.headers.get('cache-control'),'no-store');
  assert.match(result.response.headers.get('content-disposition'),/jessy-apparel-backup-\d{4}-\d{2}-\d{2}\.sqlite/);
  assert.equal(result.data.subarray(0,16).toString(),'SQLite format 3\0');
  const directory=mkdtempSync(join(tmpdir(),'jessy-backup-test-')),path=join(directory,'snapshot.sqlite');
  let snapshot;
  try {
    writeFileSync(path,result.data);snapshot=new DatabaseSync(path,{readOnly:true});
    assert.equal(snapshot.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
    assert.deepEqual(getItems(snapshot),getItems(db));assert.deepEqual(getMovements(snapshot),getMovements(db));
    assert.equal(snapshot.prepare('SELECT COUNT(*) AS n FROM suppliers').get().n,db.prepare('SELECT COUNT(*) AS n FROM suppliers').get().n);
    assert.equal(snapshot.prepare('SELECT email FROM users WHERE active=1').get().email,'admin@threadstock.local');
  } finally {snapshot?.close();for(const suffix of ['', '-wal', '-shm'])rmSync(path+suffix,{force:true});rmdirSync(directory);}
});

test('online backups preserve live WAL changes and clean temporary files on failure',async()=>{
  const directory=mkdtempSync(join(tmpdir(),'jessy-wal-test-')),path=join(directory,'live.sqlite'),copy=join(directory,'copy.sqlite');
  let source,snapshot;
  try {
    source=createDatabase(path);source.prepare('UPDATE items SET notes=? WHERE id=1').run('Committed WAL note');
    writeFileSync(copy,await databaseBackup(source,directory));snapshot=new DatabaseSync(copy,{readOnly:true});
    assert.equal(snapshot.prepare('SELECT notes FROM items WHERE id=1').get().notes,'Committed WAL note');
    assert.deepEqual(snapshot.prepare('PRAGMA foreign_key_check').all(),[]);snapshot.close();snapshot=null;
    source.close();await assert.rejects(databaseBackup(source,directory));source=null;
    assert(!readdirSync(directory).some(name=>name.startsWith('jessy-apparel-backup-')));
  } finally {
    snapshot?.close();source?.close();
    for(const file of [path,copy])for(const suffix of ['', '-wal', '-shm'])rmSync(file+suffix,{force:true});rmdirSync(directory);
  }
});

test('material history exports isolate a material even when names are identical',async()=>{
  const first=newItem({name:'Identical cotton'}),second=newItem({name:'Identical cotton'});
  const {data:{id}}=await request('/items',{body:first});await request('/items',{body:second});
  await request('/movements',{body:{itemId:id,type:'receive',quantity:1,reason:'Material history test'}});
  const result=await request('/export/movements?item='+id);assert.equal(result.status,200);
  const book=new ExcelJS.Workbook();await book.xlsx.load(result.data);const sheet=book.getWorksheet('Stock movements');
  assert.equal(sheet.rowCount,3);assert(sheet.getColumn(2).values.slice(2).every(sku=>sku===first.sku.toUpperCase()));
  assert.equal((await request('/export/movements?item=-1')).status,400);
});

test('restock exports include exact unit gaps and supplier contacts only for low stock',async()=>{
  const prefix='RESTOCK-'+crypto.randomUUID().slice(0,8).toUpperCase();
  for(const item of [newItem({sku:prefix+'-LOW',quantity:0.1,reorderLevel:0.3,supplierId:1}),newItem({sku:prefix+'-AT',quantity:0.3,reorderLevel:0.3}),newItem({sku:prefix+'-OK',quantity:1,reorderLevel:0.3})])assert.equal((await request('/items',{body:item})).status,201);
  const result=await request('/export/restock?'+new URLSearchParams({q:prefix,supplier:'1'}));assert.equal(result.status,200);
  const book=new ExcelJS.Workbook();await book.xlsx.load(result.data);const sheet=book.getWorksheet('Restock list');
  assert.equal(sheet.rowCount,3);const rows=sheet.getRows(2,2);
  const low=rows.find(row=>row.getCell(1).value===prefix+'-LOW');assert(low);
  assert.equal(low.getCell(4).value,'meter');assert.equal(low.getCell(7).value,0.2);
  const supplier=db.prepare('SELECT * FROM suppliers WHERE id=1').get();assert.equal(low.getCell(9).value,supplier.contact);assert.equal(low.getCell(10).value,supplier.phone);
  assert.equal(rows.find(row=>row.getCell(1).value===prefix+'-AT').getCell(7).value,0);
  assert.match(result.response.headers.get('content-disposition'),/jessy-apparel-restock.xlsx/);
  assert.equal((await request('/export/restock',{cookie:null})).status,401);
});

test('movement date exports include full Philippine days and reject invalid ranges',async()=>{
  const {data:{id}}=await request('/items',{body:newItem()});
  const dates=['2026-12-05T15:59:59.999Z','2026-12-05T16:00:00.000Z','2026-12-06T15:59:59.999Z','2026-12-06T16:00:00.000Z'];
  for(const [index,date] of dates.entries()) {
    const reference=`DATE-${id}-${index}`;
    assert.equal((await request('/movements',{body:{itemId:id,type:'receive',quantity:1,reference,reason:'Date boundary test'}})).status,201);
    db.prepare('UPDATE movements SET created_at=? WHERE reference=?').run(date,reference);
  }
  const query=new URLSearchParams({q:`  date-${id}-  `,type:'receive',from:'2026-12-06',to:'2026-12-06'});
  const result=await request('/export/movements?'+query);assert.equal(result.status,200);
  const book=new ExcelJS.Workbook();await book.xlsx.load(result.data);
  assert.deepEqual(book.getWorksheet('Stock movements').getColumn(9).values.slice(2).sort(),[`DATE-${id}-1`,`DATE-${id}-2`]);
  assert.equal((await request('/export/movements?from=2026-12-07&to=2026-12-06')).status,400);
  assert.equal((await request('/export/movements?from=2026-02-30')).status,400);
});

test('inventory supplier filters and trimmed searches match exported rows',async()=>{
  const assigned=newItem({supplierId:1}),unassigned=newItem({supplierId:null});
  assert.equal((await request('/items',{body:assigned})).status,201);
  assert.equal((await request('/items',{body:unassigned})).status,201);
  async function skus(query) {
    const result=await request('/export/inventory?'+new URLSearchParams(query));
    assert.equal(result.status,200);const book=new ExcelJS.Workbook();await book.xlsx.load(result.data);
    return book.getWorksheet('Inventory').getColumn(1).values.slice(2);
  }
  assert.deepEqual(await skus({q:'  '+assigned.sku.toLowerCase()+'  ',supplier:'1'}),[assigned.sku.toUpperCase()]);
  assert.deepEqual(await skus({q:assigned.sku,supplier:'unassigned'}),[]);
  assert.deepEqual(await skus({q:unassigned.sku,supplier:'unassigned'}),[unassigned.sku.toUpperCase()]);
  assert.deepEqual(await skus({q:unassigned.sku,supplier:'1'}),[]);
});

test('stale material edits cannot overwrite newer details or stock changes',async()=>{
  const item=newItem(),created=await request('/items',{body:item}),id=created.data.id;
  const {quantity,...metadata}=item;
  const version=()=>db.prepare('SELECT updated_at FROM items WHERE id=?').get(id).updated_at;
  const original=version();
  assert.equal((await request(`/items/${id}`,{method:'PATCH',body:{...metadata,name:'Newer details',expectedUpdatedAt:original}})).status,200);
  const edited=version();assert.notEqual(edited,original);
  assert.equal((await request(`/items/${id}`,{method:'PATCH',body:{...metadata,name:'Stale details',expectedUpdatedAt:original}})).status,409);
  assert.equal(db.prepare('SELECT name FROM items WHERE id=?').get(id).name,'Newer details');
  assert.equal((await request('/movements',{body:{itemId:id,type:'receive',quantity:1,reason:'Concurrent receipt'}})).status,201);
  assert.equal((await request(`/items/${id}`,{method:'PATCH',body:{...metadata,expectedUpdatedAt:edited}})).status,409);
  assert.equal((await request(`/items/${id}`,{method:'PATCH',body:{...metadata,expectedUpdatedAt:'invalid'}})).status,400);
});

test('SQLite data survives closing and reopening without reseeding',()=>{
  const directory=mkdtempSync(join(tmpdir(),'threadstock-test-')),path=join(directory,'inventory.sqlite');
  let disk=createDatabase(path);const initial=disk.prepare('SELECT COUNT(*) AS n FROM items').get().n;
  disk.prepare('UPDATE items SET notes=? WHERE id=1').run('Persisted across restart');disk.close();
  disk=createDatabase(path);assert.equal(disk.prepare('SELECT notes FROM items WHERE id=1').get().notes,'Persisted across restart');assert.equal(disk.prepare('SELECT COUNT(*) AS n FROM items').get().n,initial);disk.close();
  rmSync(directory,{recursive:true});
});

test('existing multi-user databases keep balances and recorder names with only one working login',async()=>{
  const directory=mkdtempSync(join(tmpdir(),'threadstock-upgrade-')),path=join(directory,'inventory.sqlite');
  let legacy,template,upgraded,localServer;
  try {
    template=createDatabase(':memory:');
    legacy=new DatabaseSync(path);
    legacy.exec(`CREATE TABLE users (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','staff','viewer')), created_at TEXT NOT NULL
    ); PRAGMA foreign_keys=ON; PRAGMA user_version=1;`);
    const now=new Date().toISOString();
    for(const [id,name,email,password,role] of [
      [1,'Shop owner','owner@example.com','Owner123!','admin'],
      [2,'Former staff','staff@threadstock.local','Staff123!','staff'],
      [3,'Former viewer','viewer@threadstock.local','Viewer123!','viewer'],
      [4,'Other admin','other@example.com','Other123!','admin'],
    ]) legacy.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(id,name,email,hashPassword(password),role,now);
    for(const table of ['sessions','suppliers','items','movements']) {
      legacy.exec(template.prepare('SELECT sql FROM sqlite_master WHERE type=? AND name=?').get('table',table).sql);
      if(table==='sessions')continue;
      for(const row of template.prepare(`SELECT * FROM ${table}`).all()) {
        const values=Object.values(row);
        legacy.prepare(`INSERT INTO ${table} VALUES(${values.map(()=>'?').join(',')})`).run(...values);
      }
    }
    template.close();template=null;
    for(const id of [2,3,4])legacy.prepare('UPDATE movements SET user_id=? WHERE id=?').run(id,id);
    for(const id of [1,2,3,4])legacy.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update('legacy-token-'+id).digest('hex'),id,new Date(Date.now()+3600000).toISOString());
    const items=legacy.prepare('SELECT * FROM items ORDER BY id').all();
    const movements=getMovements(legacy),suppliers=legacy.prepare('SELECT * FROM suppliers ORDER BY id').all();
    legacy.close();legacy=null;
    const result=createApp({databasePath:path});upgraded=result.db;
    assert.deepEqual(upgraded.prepare('SELECT * FROM items ORDER BY id').all(),items);
    assert.deepEqual(upgraded.prepare('SELECT * FROM suppliers ORDER BY id').all(),suppliers);
    assert.deepEqual(getMovements(upgraded),movements);
    assert.deepEqual(upgraded.prepare('PRAGMA foreign_key_check').all(),[]);
    assert.deepEqual(upgraded.prepare('SELECT id FROM users WHERE active=1').all().map(r=>r.id),[1]);
    assert.equal(upgraded.prepare('SELECT COUNT(*) AS n FROM sessions').get().n,1);
    localServer=result.app.listen(0,'127.0.0.1');await new Promise(resolve=>localServer.once('listening',resolve));
    const url=`http://127.0.0.1:${localServer.address().port}/api`;
    for(const [id,email,password] of [[2,'staff@threadstock.local','Staff123!'],[3,'viewer@threadstock.local','Viewer123!'],[4,'other@example.com','Other123!']]) {
      const login=await fetch(url+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});
      assert.equal(login.status,401);
      assert.equal((await fetch(url+'/workspace',{headers:{cookie:'session=legacy-token-'+id}})).status,401);
    }
    assert.equal((await fetch(url+'/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'owner@example.com',password:'Owner123!'})})).status,200);
    assert.equal((await fetch(url+'/workspace',{headers:{cookie:'session=legacy-token-1'}})).status,200);
    await new Promise(resolve=>localServer.close(resolve));localServer=null;upgraded.close();upgraded=null;
    upgraded=createDatabase(path);
    assert.deepEqual(upgraded.prepare('SELECT id FROM users WHERE active=1').all().map(r=>r.id),[1]);
    assert.deepEqual(getMovements(upgraded),movements);
  } finally {
    if(localServer)await new Promise(resolve=>localServer.close(resolve));
    legacy?.close();template?.close();upgraded?.close();
    rmSync(directory,{recursive:true});
  }
});
