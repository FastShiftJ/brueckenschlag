// echte Bedienung: Maus und Touch bauen, Rückgängig, Löschen, Speichern, alle 10 Level im Browser fahren
const {chromium}=require('playwright');let bad=0;const ok=(n,c,i='')=>{if(!c)bad++;console.log((c?'ok     ':'FEHLER ')+n+' '+i)};
(async()=>{const b=await chromium.launch(),errs=[];const mk=async o=>{const c=await b.newContext(o),p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.route(/googleapis|gstatic/,r=>r.abort());await p.goto('file://'+require('path').resolve(__dirname,'../index.html')+'');return p};
const px=(p,x,y)=>p.evaluate(([x,y])=>BRUECKE.toPx(x,y),[x,y]),n=p=>p.evaluate(()=>BRUECKE.state().beams.length);
const mouse=async()=>{const p=await mk({viewport:{width:1100,height:700}});await p.click('#go');await p.waitForTimeout(200);
 const drag=async(a,b)=>{const s=await px(p,...a),e=await px(p,...b);await p.mouse.move(...s);await p.mouse.down();await p.mouse.move((s[0]+e[0])/2,(s[1]+e[1])/2);await p.mouse.move(...e);await p.mouse.up()};
 await drag([0,0],[2,0]);await drag([2,0],[4,0]);ok('Maus: Straße ziehen',await n(p)===2);
 await p.click('#mat-wood');await drag([0,-2],[2,0]);await drag([4,-2],[2,0]);ok('Maus: Holz ziehen',await n(p)===4);
 await p.keyboard.press('Control+z');ok('Strg+Z',await n(p)===3);await p.click('#redo');ok('Wiederholen',await n(p)===4);
 const m=await px(p,1,-1);await p.mouse.click(...m,{button:'right'});ok('Rechtsklick löscht',await n(p)===3);await p.click('#undo');
 await p.click('#del');await p.mouse.click(...m);ok('Löschwerkzeug',await n(p)===3);await p.click('#undo');await p.click('#del');
 await p.click('#clear');ok('Alles weg',await n(p)===0);await p.click('#undo');ok('Rückgängig danach',await n(p)===4);
 // Tippen statt Ziehen, Materialtausch
 const r=await px(p,1,0);await p.mouse.click(...r);ok('Antippen tauscht Material',await p.evaluate(()=>BRUECKE.state().beams.filter(b=>b[4]==='wood').length===3));await p.click('#undo');
 await p.click('#test');await p.waitForSelector('#result:not([hidden])',{timeout:25000});await p.waitForTimeout(900);ok('Level 1 geschafft',(await p.textContent('#rtitle')).includes('Geschafft'),await p.textContent('#rtext'));
 await p.reload();ok('Fortschritt nach Neuladen',(await p.textContent('#sum')).match(/^[123] von/),await p.textContent('#sum'));await p.click('#lv-steg');ok('Bauplan gespeichert',await n(p)===4);
 await p.click('#clear');await p.click('#mat-wood');await drag([0,0],[2,0]);await p.click('#test');ok('Test ohne Straße abgelehnt',(await p.textContent('#toast')).includes('durchgehend'))};
const touch=async()=>{const p=await mk({viewport:{width:390,height:780},hasTouch:true,isMobile:true});await p.tap('#go');await p.waitForTimeout(200);const cdp=await p.context().newCDPSession(p);
 const T=(type,...pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],id)=>({x,y,id}))});
 const s=await px(p,0,0),e=await px(p,2,0);await T('touchStart',s);await T('touchMove',[(s[0]+e[0])/2,s[1]]);await T('touchMove',e);await p.waitForTimeout(120);await T('touchEnd');ok('Touch: Ziehen',await n(p)===1);
 await p.touchscreen.tap(...await px(p,2,0));await p.touchscreen.tap(...await px(p,4,0));ok('Touch: Antippen',await n(p)===2);
 const z=await p.evaluate(()=>BRUECKE.state().cam.s);await T('touchStart',[150,350],[230,350]);await T('touchMove',[110,350],[270,350]);await T('touchEnd');ok('Touch: Zoomen mit zwei Fingern',await p.evaluate(()=>BRUECKE.state().cam.s)>z*1.5&&await n(p)===2);
 for(const w of [360,390,700]){await p.setViewportSize({width:w,height:740});ok('kein Überlauf '+w,await p.evaluate(()=>[...document.querySelectorAll('#hud,#build,#build button')].every(q=>q.getBoundingClientRect().right<=innerWidth+.5&&q.scrollWidth<=q.clientWidth+1)))}
 await p.setViewportSize({width:780,height:360});await p.waitForTimeout(200);};
const all=async()=>{const p=await mk({viewport:{width:800,height:600}});const r=await p.evaluate(()=>LEVELS.map(l=>{const q=Physik.simulate(l,l.plan);return [l.id,q.ok,q.broken,q.peak.toFixed(2),Physik.totalCost(l.plan)<=l.three]}));ok('Alle 10 Level im Browser',r.every(q=>q[1]&&!q[2]&&q[4]),JSON.stringify(r))};
await Promise.all([mouse(),touch(),all()]);ok('keine Skriptfehler',!errs.length,errs.join('|'));await b.close();process.exit(bad?1:0)})().catch(e=>{console.log(e);process.exit(1)});
