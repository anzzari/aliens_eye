const {chromium}=require('playwright');const fs=require('fs');const {spawn}=require('child_process');
const B=__dirname+'/build/';const mode=process.argv[2]||'preview';
(async()=>{
 const br=await chromium.launch();const pg=await br.newPage({viewport:{width:1080,height:1920}});
 const errs=[];pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await pg.goto('file://'+__dirname+'/ad.html');
 const tl=JSON.parse(fs.readFileSync(B+'timeline.json'));
 const r=await pg.evaluate(t=>window.init(t),tl);fs.writeFileSync(B+'cues.json',JSON.stringify(r.cues));fs.writeFileSync(B+'sc.json',JSON.stringify(r.SC));
 const el=await pg.$('canvas');
 if(mode==='preview'){const ts=(process.argv[3]||'0.5,1.6,2.5,4.4,5.8,7.6,8.6,10.0,11.5,12.6,14.6').split(',').map(Number);
   for(const t of ts){await pg.evaluate(t=>window.draw(t),t);await el.screenshot({path:B+`prev_${t.toFixed(2)}.png`})}}
 else{const ff=spawn('ffmpeg',['-y','-f','image2pipe','-framerate','30','-c:v','png','-i','-','-c:v','libx264','-preset','slow','-crf','18','-pix_fmt','yuv420p',B+'video.mp4'],{stdio:['pipe','ignore','inherit']});
   for(let f=0;f<1800;f++){await pg.evaluate(t=>window.draw(t),f/30);const buf=await el.screenshot({type:'png'});if(!ff.stdin.write(buf))await new Promise(r=>ff.stdin.once('drain',r));if(f%50==0)console.log('frame',f)}
   ff.stdin.end();await new Promise(r=>ff.on('close',r))}
 console.log('errors:',errs);await br.close()})();
