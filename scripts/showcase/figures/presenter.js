// An original drawn presenter. Face centre at (0,0), face half-width 84, chin at y 118.
function P(g,x,y,s,o={}){const {turn=0,mouth=0,blink=0,wave=null,lean=0,bob=0}=o,T=(...a)=>g.translate(...a);
 g.save();T(x,y);g.scale(s,s);const f=(c,fn)=>{g.fillStyle=c;g.beginPath();fn();g.fill()},l=(c,w,fn)=>{g.strokeStyle=c;g.lineWidth=w;g.lineCap=g.lineJoin='round';g.beginPath();fn();g.stroke()};
 g.save();T(0,bob);g.rotate(lean);
 // hair behind
 f('#2b1d3d',()=>{g.moveTo(-104,-40);g.bezierCurveTo(-128,-150,128,-150,106,-40);g.bezierCurveTo(140,40,132,120,112,176);g.quadraticCurveTo(0,214,-112,176);g.bezierCurveTo(-134,120,-140,40,-104,-40)});g.restore();
 // body
 f('#c98257',()=>{g.moveTo(-34,80);g.lineTo(34,80);g.lineTo(40,190);g.lineTo(-40,190)});
 f('#fff1dc',()=>{g.moveTo(-66,170);g.quadraticCurveTo(0,226,66,170);g.lineTo(90,1800);g.lineTo(-90,1800)});
 f('#ff6b3d',()=>{g.moveTo(-52,166);g.bezierCurveTo(-120,186,-196,190,-214,290);g.lineTo(-240,1800);g.lineTo(-40,1800);g.bezierCurveTo(-30,600,-48,380,-52,166)});
 f('#ff6b3d',()=>{g.moveTo(52,166);g.bezierCurveTo(120,186,196,190,214,290);g.lineTo(240,1800);g.lineTo(40,1800);g.bezierCurveTo(30,600,48,380,52,166)});
 f('#e2522a',()=>{g.moveTo(-52,166);g.lineTo(-98,196);g.lineTo(-74,300);g.lineTo(-100,330);g.lineTo(-44,470);g.quadraticCurveTo(-42,300,-52,166)});
 f('#e2522a',()=>{g.moveTo(52,166);g.lineTo(98,196);g.lineTo(74,300);g.lineTo(100,330);g.lineTo(44,470);g.quadraticCurveTo(42,300,52,166)});
 l('#d9481f',5,()=>{g.moveTo(-158,330);g.quadraticCurveTo(-150,520,-166,760);g.moveTo(158,330);g.quadraticCurveTo(150,520,166,760)});
 // hand gesture
 if(wave){const [hx,hy]=wave;l('#d9481f',64,()=>{g.moveTo(180,420);g.lineTo(hx,hy+70)});l('#ff6b3d',56,()=>{g.moveTo(180,420);g.lineTo(hx,hy+70)});l('#e8a077',40,()=>{g.moveTo(hx,hy+34);g.lineTo(hx,hy+6)});
  l('#e8a077',15,()=>{for(const [a,b] of [[-20,-34],[-5,-46],[10,-44],[23,-30]]){g.moveTo(hx+a*.55,hy);g.lineTo(hx+a,hy+b)}g.moveTo(hx-14,hy+20);g.lineTo(hx-38,hy+2)})}
 // head
 g.save();T(0,bob);g.rotate(lean);const k=turn*16;
 f('#d98f66',()=>{g.ellipse(-86,16,15,22,0,0,7);g.ellipse(86,16,15,22,0,0,7)});
 f('#e8a077',()=>{g.moveTo(-86,-30);g.bezierCurveTo(-90,60,-52,118,0,118);g.bezierCurveTo(52,118,90,60,86,-30);g.bezierCurveTo(80,-116,-80,-116,-86,-30)});
 f('rgba(232,96,72,.28)',()=>{g.ellipse(-48+k,48,17,10,0,0,7);g.ellipse(48+k,48,17,10,0,0,7)});
 // fringe
 f('#2b1d3d',()=>{g.moveTo(-94,14);g.bezierCurveTo(-112,-128,100,-142,96,14);g.bezierCurveTo(88,-22,70,-48,34+k,-62);g.bezierCurveTo(-10+k,-44,-66,-46,-94,14)});
 l('#4a3463',5,()=>{g.moveTo(-60,-78);g.quadraticCurveTo(-20,-110,30,-104)});
 // eyes
 for(const e of [-34,34]){const ex=e+k;f('#fff',()=>g.ellipse(ex,6,15,Math.max(1.5,14*(1-blink)),0,0,7));if(blink<.6){f('#2b1d3d',()=>g.arc(ex+turn*4,7,9.5,0,7));f('#fff',()=>g.arc(ex+turn*4+3,3,3,0,7))}
  l('#2b1d3d',5,()=>{g.moveTo(ex-17,2-6*(1-blink));g.quadraticCurveTo(ex,-14+18*blink,ex+17,2-6*(1-blink))});l('#2b1d3d',6,()=>{g.moveTo(ex-17,-25);g.quadraticCurveTo(ex,-34,ex+17,-26)})}
 l('#c4754c',5,()=>{g.moveTo(k*1.4+2,14);g.quadraticCurveTo(k*1.4+10,36,k*1.4-4,38)});
 // mouth
 const mw=22-mouth*5,mh=3+mouth*17,my=68;if(mouth<.12)l('#7a2d33',6,()=>{g.moveTo(k-mw,my-3);g.quadraticCurveTo(k,my+13,k+mw,my-3)});
 else{f('#7a2330',()=>{g.moveTo(k-mw,my-4);g.quadraticCurveTo(k,my-9,k+mw,my-4);g.quadraticCurveTo(k+mw*.7,my+mh*1.3,k,my+mh*1.3);g.quadraticCurveTo(k-mw*.7,my+mh*1.3,k-mw,my-4)});f('#fff',()=>{g.moveTo(k-mw+4,my-4);g.quadraticCurveTo(k,my-8,k+mw-4,my-4);g.quadraticCurveTo(k,my+3,k-mw+4,my-4)})}
 g.restore();g.restore();}
function room(g,w,h){const f=(c,x,y,a,b,r=0)=>{g.fillStyle=c;g.beginPath();g.roundRect(x,y,a,b,r);g.fill()};const k=h/720;g.save();g.scale(k,k);w/=k;
 f('#25475c',0,0,w,720);f('#1e3b4d',0,560,w,160);f('#f7c873',90,90,230,250,14);f('#ffe2a1',102,102,206,226,8);f('#25475c',200,102,8,226);f('#f39a5c',102,250,206,78,0);f('#25475c',102,208,206,8);
 f('#16303f',900,170,300,14,5);f('#16303f',900,330,300,14,5);[['#ff6b3d',920,90],['#ffd08a',952,76],['#7cc7b2',986,96],['#f1ead9',1016,84]].forEach(([c,x,y])=>f(c,x,y,24,170-y,3));
 f('#c8643c',1110,122,56,48,8);g.fillStyle='#4f9d78';for(const [x,y,r] of [[1138,80,-.1],[1112,96,-.7],[1164,96,.7]]){g.beginPath();g.ellipse(x,y,14,40,r,0,7);g.fill()}
 f('#ffd08a',930,250,80,80,40);f('#16303f',1050,262,120,68,8);f('#7cc7b2',1058,270,104,52,4);
 f('#c8643c',560,470,90,90,12);g.fillStyle='#4f9d78';for(const [x,y,r] of [[605,390,0],[565,410,-.6],[645,410,.6],[540,450,-1],[670,450,1]]){g.beginPath();g.ellipse(x,y,20,70,r,0,7);g.fill()}
 g.restore();}
