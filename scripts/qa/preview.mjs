// Isolated browser QA fixture. Never loads credentials or connects to a database.
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
if(!process.argv.includes('--fixtures'))throw new Error('Pass --fixtures to run isolated browser QA.');
const root=resolve('dist');
const version={id:'22222222-2222-4222-8222-222222222222',dish_id:'11111111-1111-4111-8111-111111111111',version_number:1,ingredients:['2 cups flour','1 tsp salt','1 cup warm water'],directions:['Mix the dough and knead until smooth.','Let rise for an hour, then bake until golden.'],notes:'Try a little rosemary next time.',tags:['bread','weekend'],photo_paths:['44444444-4444-4444-8444-444444444444'],photo_positions:{'44444444-4444-4444-8444-444444444444':{x:50,y:50}},status:'in_testing',created_at:'2026-01-01T12:00:00Z'};
const dishes=[{id:version.dish_id,name:'Sunday bread',description:'A simple loaf worth slowing down for.',status:'in_testing',best_version:version.id,best:version,created_at:version.created_at}];
dishes.push(...['Iced latte','Mango smoothie','Lemon cheesecake','Chicken soup','Sunday sourdough'].map((name,index)=>({...dishes[0],id:'qa-icon-'+index,name,description:'',best:null,best_version:null})));
http.createServer(async(req,res)=>{try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/api/photos/44444444-4444-4444-8444-444444444444'){res.setHeader('content-type','image/jpeg');res.end(await readFile('public/assets/login-bg.jpg'));return;}
  if(path.startsWith('/api/')){
    let data;
    if(path==='/api/session')data={user:{id:'33333333-3333-4333-8333-333333333333',email:'kitchen@example.invalid',emailVerified:true}};
    else if(path==='/api/dishes'||path==='/api/dishes/export')data=dishes;
    else if(path.endsWith('/versions'))data=[version];
    else if(path==='/api/notes')data=[{id:'note-fixture',title:'A note for next Sunday',content:'Save a little dough for a pizza experiment.',tags:['ideas'],created_at:version.created_at}];
    else if(path==='/api/account')data={restoreAvailable:false,restored:true};
    else{res.statusCode=405;data={message:'Read-only browser QA fixture.'};}
    res.setHeader('content-type','application/json');res.end(JSON.stringify(data));return;
  }
  const file=resolve(root,'.'+decodeURIComponent(path==='/'?'/index.html':path));if(!file.startsWith(root+sep)){res.statusCode=403;res.end();return;}
  res.setHeader('content-type',({'.js':'application/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.jpg':'image/jpeg','.ttf':'font/ttf'})[extname(file)]||'application/octet-stream');res.end(await readFile(file));
}catch{res.statusCode=404;res.end('Not found');}}).listen(4173,'127.0.0.1',()=>console.log('Read-only fixture QA: http://127.0.0.1:4173'));
