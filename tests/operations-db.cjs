const {PGlite}=require("@electric-sql/pglite");
const {init,call}=require("./shift-db.cjs");
const assert=require("node:assert/strict");
const sql=name=>require("node:fs").readFileSync(__dirname+"/../server/"+name+".sql","utf8");
const uid=n=>"11111111-1111-1111-1111-00000000000"+n;
const shift=uid(6),other=uid(7),card=uid(8);
async function setup(db){
 await init(db);
 await db.exec("reset role; create publication supabase_realtime");
 await db.exec(sql("operations"));
 await db.exec(`
 insert into fv.staff values ('${uid(2)}','TEST2','qc'),('${uid(3)}','TEST3','operator'),('${uid(4)}','TEST4','viewer');
 insert into fv2.shifts(id,name,source) values ('${shift}','TEST','demo'),('${other}','SECOND','unknown');
 insert into fv2.assignments values ('${shift}','${uid(2)}',0,'qc'),('${shift}','${uid(3)}',1,'operator'),('${shift}','${uid(4)}',-1,'viewer');
 insert into fv2.cards(id,shift,code,lot,changed) values ('${card}','${shift}','B001','LOT1',now()-interval '31 minutes'),
 ('${uid(9)}','${other}','B001','LOT1',now());
 set role authenticated`);
}
function rpc(db,n,op,args={shift}){
 return db.transaction(async t=>{
  await t.query("select set_config('app.uid',$1,true)",[uid(n)]);
  return (await t.query("select public.fv_operations($1,$2::jsonb) as data",[op,JSON.stringify(args)])).rows[0].data;
 });
}
module.exports={setup,rpc,shift,card};
async function test(){
 const db=new PGlite();
 try{
  await setup(db);
  const move=(n,x={})=>rpc(db,n,'move',{shift,card,station:0,version:0,action:'pass',...x});
  await db.exec("set role anon");
  await assert.rejects(rpc(db,2,'read'),/permission denied/);
  await assert.rejects(move(2),/permission denied/);
  await assert.rejects(db.exec("select * from fv2.cards"),/permission denied/);
  await assert.rejects(db.exec("select * from public.fv2_signal"),/permission denied/);
  await db.exec("set role authenticated");
  for(const table of ['cards','assignments','events','shifts']){
   for(const query of ['select * from ','delete from '])
    await assert.rejects(db.exec(query+'fv2.'+table),/permission denied/);
  }
  await assert.rejects(db.exec('update public.fv2_signal set tick=0'),/permission denied/);
  await assert.rejects(db.exec("update fv2.cards set station=5"),/permission denied/);
  await assert.rejects(db.exec("insert into fv2.assignments default values"),/permission denied/);
  assert.deepEqual(await rpc(db,1,'list'),[]);
  await assert.rejects(move(1),/DENIED/);
  await assert.rejects(move(5),/DENIED/);
  await assert.rejects(move(4),/DENIED/);
  await assert.rejects(move(3,{station:1,action:'finish'}),/DENIED/);
  await assert.rejects(move(2,{station:1}),/DENIED/);
  await assert.rejects(move(2,{shift:other}),/DENIED/);
  await assert.rejects(move(2,{card:uid(9)}),/DENIED/);
  await assert.rejects(rpc(db,2,'read',{shift:other}),/DENIED/);
  await assert.rejects(move(2,{action:'finish'}),/INVALID/);
  await assert.rejects(move(2,{action:'hold'}),/INVALID/);
  await assert.rejects(move(2,{version:null}),/STALE/);
  assert.equal((await rpc(db,3,'read')).cards.length,0);
  const old=await call(db,1,'open',{name:'LEGACY'});
  await call(db,1,'grant',{email:'user4@example.org',badge:'TEST4',role:'qc'});
  await assert.rejects(rpc(db,4,'read'),/DENIED/);
  await assert.rejects(move(4),/DENIED/);
  await call(db,1,'grant',{email:'user4@example.org',badge:'TEST4',role:'viewer'});
  assert.equal((await call(db,2,'read',{shift:old.id})).cards.length,40);
  await assert.rejects(call(db,2,'move',{shift,code:'B001',version:0,action:'Pass'}),/uuid|integer|bigint/);
  await call(db,2,'move',{shift:old.id,code:'B001',version:0,action:'Pass'});
  assert.equal((await rpc(db,4,'read')).cards[0].version,0);
  await move(2,{action:'hold',reason:'Hole'});
  await assert.rejects(move(2),/STALE/);
  for(const [n,count] of [[1,0],[2,1]]){
   await db.exec("set app.uid='"+uid(n)+"'");
   assert.equal((await db.query('select * from public.fv2_signal')).rows.length,count);
  }
  await move(2,{action:'recheck',version:1});
  await move(2,{action:'release',version:2});
  await assert.rejects(move(2,{version:3}),/DENIED/);
  await move(3,{station:1,version:3,action:'finish'});
  assert.equal((await rpc(db,4,'read')).cards[0].events.length,4);
  for(const [station,n,action] of [[2,3,"finish"],[3,3,"finish"],[4,2,"pass"],[5,3,"finish"]]){
   await db.exec("reset role; update fv2.assignments set station="+station+" where person='"+uid(n)+"';set role authenticated");
   await move(n,{station,version:station+2,action});
  }
  assert.equal((await rpc(db,4,'read')).cards[0].state,'done');
  await assert.rejects(move(3,{station:5,version:8,action:'finish'}),/INVALID/);
  await db.exec("reset role; update fv2.shifts set closed=now(); update fv.staff set role='disabled' where badge='TEST4';set role authenticated");
  await assert.rejects(move(3),/DENIED/);
  await assert.rejects(rpc(db,4,'read'),/DENIED/);
  await db.exec('reset role');
  await db.exec(sql('operations.rollback'));
  await db.exec('set role authenticated');
  assert.equal((await call(db,2,'read',{shift:old.id,code:'B001'})).history.length,1);
  console.log("PASS v2 permissions, isolation, transitions, history, signal RLS and rollback");
 }finally{await db.close()}
}
if(require.main===module)test().catch(e=>{console.error(e.message,e.position,e.where);process.exitCode=1});
