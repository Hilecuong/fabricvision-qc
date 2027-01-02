const {PGlite}=require("@electric-sql/pglite");
const fs=require("node:fs"),assert=require("node:assert/strict"),os=require("node:os"),path=require("node:path");
const folder=fs.mkdtempSync(path.join(os.tmpdir(),"fv-shifts-"));
async function init(db){
  await db.exec(`create schema auth;
    create role authenticated;create role anon;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql as $$ select current_setting('app.uid')::uuid $$;
    insert into auth.users select ('11111111-1111-1111-1111-00000000000'||n)::uuid,'user'||n||'@example.org',now() from generate_series(1,5)n;`);
  await db.exec(fs.readFileSync(path.join(__dirname,"../server/shifts.sql"),"utf8"));
  await db.exec(fs.readFileSync(path.join(__dirname,"../server/camera.sql"),"utf8"));
  await db.exec("insert into fv.staff select id,'ADMIN','admin' from auth.users where email='user1@example.org';set role authenticated;");
}
async function call(db,user,op,args={}){
  return db.transaction(async tx=>{
    await tx.query("select set_config('app.uid',$1,true)",["11111111-1111-1111-1111-00000000000"+user]);
    if(op==="camera")return (await tx.query("select public.fv_camera_move($1::jsonb) as data",[JSON.stringify(args)])).rows[0].data;
    return (await tx.query("select public.fv_shift($1,$2::jsonb) as data",[op,JSON.stringify(args)])).rows[0].data;
  });
}
module.exports={init,call};
async function run(){
  let db=new PGlite(folder);
  try{
    await init(db);
    const rpc=(...a)=>call(db,...a);
    await assert.rejects(db.query('select * from fv.cards'),/permission denied/);
    await assert.rejects(rpc(5,"read"),/FV_DENIED/);
    const assign=(n,role)=>rpc(1,"grant",{badge:"ID"+n,email:"user"+n+"@example.org",role});
    await assign(2,"qc");await assign(3,"operator");await assign(4,"viewer");
    await assert.rejects(rpc(2,"open",{name:"AA"}),/FV_DENIED/);
    await assert.rejects(rpc(3,"grant",{role:"admin"}),/FV_DENIED/);
    const {id:shift}=await rpc(1,"open",{name:"TEST-A"});
    const code="B003";
    const alternate={engine:"V46",count:0,threshold:null,at:Date.now()};
    await rpc(2,"camera",{shift,code:"B008",version:0,action:"Pass",note:"",ai:alternate});
    assert.deepEqual((await rpc(4,"read",{shift,code:"B008"})).history[0].ai,alternate);
    const act=(n,version,action,note="")=>rpc(n,"move",{shift,code,version,action,note});
    await assert.rejects(act(3,0,"Pass"),/FV_DENIED/);
    await assert.rejects(act(4,0,"Pass"),/FV_DENIED/);
    await assert.rejects(act(2,0,"Hold"),/FV_NOTE/);
    const ai={engine:"YOLO",threshold:.15,count:2,at:Date.now()};
    const camera=(user,e)=>rpc(user,"camera",{shift,code,version:0,action:"Hold",note:"Hole",ai:e});
    for(const bad of [{...ai,photo:"no"},{...ai,threshold:1},{...ai,count:-1},{...ai,engine:"x"},null])
      await assert.rejects(camera(2,bad),/FV_AI_INVALID/);
    for(const user of [3,4,5])await assert.rejects(camera(user,ai),/FV_DENIED/);
    assert.deepEqual((await camera(2,ai)).ai,ai);
    await assert.rejects(camera(2,ai),/FV_STALE/);
    assert.equal((await rpc(4,"read",{shift,code:"B002"})).history.length,0);
    await assert.rejects(act(3,1,"Send"),/FV_INVALID/);
    await act(3,1,"Rework","Repaired");await act(2,2,"Release");await act(3,3,"Send");
    await db.close();db=new PGlite(folder);await db.exec("set role authenticated");
    const outcomes=await Promise.allSettled([act(3,4,"Receive"),act(3,4,"Receive")]);
    assert.equal(outcomes.filter(o=>o.status==="fulfilled").length,1);
    const data=await rpc(4,"read",{shift,code});
    assert.deepEqual(data.history[4].ai,ai);assert.equal(data.history[0].ai,null);
    assert.equal(data.cards.length,40);assert.equal(data.history.length,5);
    assert.equal(data.history[0].badge,"ID3");assert.equal(data.history[4].note,"Hole");
    await assign(3,"disabled");await assert.rejects(rpc(3,"read"),/FV_DENIED/);
    await rpc(1,"close",{shift});await assert.rejects(act(1,5,"Finish"),/FV_CLOSED/);
    assert.equal((await rpc(2,"read",{shift,code})).history.length,5);
    console.log("PASS permissions, hold, restart, duplicate receipt, revocation, closed history");
  }finally{await db.close()}
}
if(require.main===module)run().catch(e=>{console.error(e.message,e.position);process.exitCode=1});
