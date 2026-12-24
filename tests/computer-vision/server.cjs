const http=require("node:http"),path=require("node:path"),fs=require("node:fs");
const root=path.resolve(__dirname,"../..");
async function serve(run){
  const server=http.createServer((req,res)=>{
    if(process.env.FV_ISOLATED==="1"){
      res.setHeader("Cross-Origin-Opener-Policy","same-origin");
      res.setHeader("Cross-Origin-Embedder-Policy","require-corp");
    }
    let file=new URL(req.url,"http://localhost").pathname;
    if(file.endsWith("/"))file+="index.html";
    if(!/^\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(html|js|css|jpg|onnx|txt|json|csv)$/i.test(file))return res.writeHead(404).end();
    const full=path.resolve(root,"."+file);
    if(!full.startsWith(root+path.sep)||!fs.existsSync(full)||!fs.statSync(full).isFile())return res.writeHead(404).end();
    res.setHeader("Content-Type",({".html":"text/html",".js":"text/javascript",".css":"text/css",".jpg":"image/jpeg",".onnx":"application/octet-stream"})[path.extname(full)]||"application/octet-stream");
    fs.createReadStream(full).pipe(res);
  });
  await new Promise((resolve,reject)=>server.once("error",reject).listen(require.main===module ? Number(process.env.PORT || 8711) : 0,"127.0.0.1",resolve));
  try {await run("http://127.0.0.1:"+server.address().port)} finally {server.closeAllConnections();server.close()}
}
module.exports=serve;
if(require.main===module)serve(base=>{
  console.log(base+"/modules/computer-vision/");
  return new Promise(resolve=>process.once("SIGINT",resolve));
});
