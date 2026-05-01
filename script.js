const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const $ = id => document.getElementById(id);
const screens = ["startPage","modesPage","shopPage","dailyPage","settingsPage","instructionsPage","aboutPage","pausePage","gameEndContainer"].map($);
const ui = {
  startPage: $("startPage"), modesPage: $("modesPage"), shopPage: $("shopPage"), dailyPage: $("dailyPage"), settingsPage: $("settingsPage"),
  instructionsPage: $("instructionsPage"), aboutPage: $("aboutPage"), pausePage: $("pausePage"), inGameUI: $("inGameUI"), gameEnd: $("gameEndContainer"),
  playBtn: $("playBtn"), modesBtn: $("modesBtn"), shopBtn: $("shopBtn"), dailyBtn: $("dailyBtn"), dailyPlayBtn: $("dailyPlayBtn"), settingsBtn: $("settingsBtn"),
  instructionsBtn: $("instructionsBtn"), aboutBtn: $("aboutBtn"), pauseBtn: $("pauseBtn"), resumeBtn: $("resumeBtn"), quitBtn: $("quitBtn"),
  retryBtn: $("retryBtn"), returnHome: $("returnHome"), resetBest: $("resetBest"), difficulty: $("difficulty"), soundToggle: $("soundToggle"),
  score: $("score"), strikes: $("strikeScore"), strikeLimit: $("strikeLimit"), time: $("time"), shield: $("shieldTime"), combo: $("comboText"), modeName: $("modeName"),
  bestScoreMenu: $("bestScoreMenu"), coinsMenu: $("coinsMenu"), xpMenu: $("xpMenu"), finalScore: $("finalScoreText"), rewardText: $("rewardText"), newBest: $("newBestText"),
  alertTimer: $("alertTimer"), toast: $("toast"), modeGrid: $("modeGrid"), shopGrid: $("shopGrid")
};

const modes = {
  classic: { name:"Classic", desc:"3 strikes, bombs, 2 minutes.", time:120, strikes:3, bomb:0.18, shield:0.08, star:0.07, spawn:760, missHurts:true },
  arcade: { name:"Arcade", desc:"60 seconds, faster points.", time:60, strikes:99, bomb:0.14, shield:0.08, star:0.15, spawn:620, scoreBoost:1.2 },
  survival: { name:"Survival", desc:"Endless, speed grows forever.", time:0, strikes:3, bomb:0.2, shield:0.08, star:0.08, spawn:820, endless:true },
  zen: { name:"Zen", desc:"No bombs. Relax and slice.", time:90, strikes:99, bomb:0, shield:0.1, star:0.12, spawn:760 },
  bomb: { name:"Bomb Rush", desc:"More bombs, bigger risk.", time:90, strikes:3, bomb:0.36, shield:0.12, star:0.1, spawn:600, scoreBoost:1.5 },
  combo: { name:"Combo Rush", desc:"Combos are everything.", time:90, strikes:5, bomb:0.16, shield:0.08, star:0.1, spawn:540, comboBoost:true },
  boss: { name:"Boss Mode", desc:"Break the giant boss ball.", time:120, strikes:3, bomb:0.18, shield:0.08, star:0.07, spawn:700, boss:true },
  hardcore: { name:"Hardcore", desc:"One bomb ends the run.", time:120, strikes:1, bomb:0.24, shield:0.03, star:0.08, spawn:520, scoreBoost:2 }
};

const difficulties = {
  easy: { spawnMul:.92, speedMul:.9, gravity:.16 },
  normal: { spawnMul:1, speedMul:1, gravity:.18 },
  ninja: { spawnMul:1.18, speedMul:1.16, gravity:.2 }
};

const shopItems = {
  classic:{ name:"Classic Blade", price:0, color:"#ffffff" },
  fire:{ name:"Fire Blade", price:120, color:"#ff6b35" },
  ice:{ name:"Ice Blade", price:160, color:"#4dabf7" },
  neon:{ name:"Neon Blade", price:220, color:"#9d4edd" },
  gold:{ name:"Gold Blade", price:300, color:"#ffac41" }
};

let save = JSON.parse(localStorage.getItem("ballNinjaProSave") || "null") || { best:0, coins:0, xp:0, unlocked:["classic"], blade:"classic" };
let width=0,height=0, score=0,strikes=0,timeLeft=0,shieldTime=0,combo=0,comboTimer=0, currentMode="classic", isGameStarted=false,isGamePaused=false;
let animationId=null, spawnTimer=null, gameTimer=null, balls=[], particles=[], mouseLines=[], pointerDown=false, keys=new Set();
let boss=null;

function saveGame(){ localStorage.setItem("ballNinjaProSave", JSON.stringify(save)); }
function showScreen(screen){ screens.forEach(s=>s.classList.add("hidden")); if(screen) screen.classList.remove("hidden"); }
function resizeCanvas(){ const dpr=Math.min(devicePixelRatio||1,2); width=innerWidth;height=innerHeight; canvas.width=Math.floor(width*dpr);canvas.height=Math.floor(height*dpr);canvas.style.width=width+"px";canvas.style.height=height+"px";ctx.setTransform(dpr,0,0,dpr,0,0); }
function fmt(t){ if(!t) return "∞"; return `${String(Math.floor(t/60)).padStart(2,"0")}:${String(t%60).padStart(2,"0")}`; }
function dist(a,b,c,d){ return Math.hypot(a-c,b-d); }
function rand(min,max){ return Math.random()*(max-min)+min; }
function mode(){ return modes[currentMode]; }
function diff(){ return difficulties[ui.difficulty.value] || difficulties.normal; }
function multiplier(){ return Math.max(1, Math.min(8, 1 + Math.floor(combo/5))); }

class Ball{
  constructor(type="ball"){
    this.type=type; this.x=rand(38,width-38); this.y=height+60; this.size=type==="bomb"?26:type==="shield"?23:type==="star"?22:rand(22,40);
    this.speedY=rand(11,16)*diff().speedMul; this.speedX=rand(-3.6,3.6); this.rotation=0; this.color=`hsl(${rand(0,360)},82%,58%)`; this.hp=1;
    if(type==="boss"){this.x=width/2;this.y=height+110;this.size=Math.min(width,height)*.14;this.speedY=8;this.hp=32;}
  }
  update(){ this.y-=this.speedY; this.x+=this.speedX; this.speedY-=diff().gravity; this.rotation+=.11; }
  draw(){ ctx.save();ctx.translate(this.x,this.y);ctx.rotate(this.rotation);
    if(this.type==="bomb") drawShuriken(this.size); else if(this.type==="shield") drawShield(this.size); else if(this.type==="star") drawStar(this.size); else if(this.type==="boss") drawBoss(this); else drawBall(this);
    ctx.restore(); }
}
class Particle{ constructor(x,y,color){this.x=x;this.y=y;this.vx=rand(-5,5);this.vy=rand(-6,4);this.life=34;this.size=rand(2,6);this.color=color} update(){this.x+=this.vx;this.y+=this.vy;this.vy+=.11;this.life--} draw(){ctx.globalAlpha=Math.max(this.life/34,0);ctx.beginPath();ctx.arc(this.x,this.y,this.size,0,Math.PI*2);ctx.fillStyle=this.color;ctx.fill();ctx.globalAlpha=1} }

function drawBall(b){ const g=ctx.createRadialGradient(-8,-10,3,0,0,b.size);g.addColorStop(0,"#fff");g.addColorStop(.25,"#ffe066");g.addColorStop(1,b.color);ctx.beginPath();ctx.arc(0,0,b.size,0,Math.PI*2);ctx.fillStyle=g;ctx.fill();ctx.strokeStyle="rgba(255,255,255,.45)";ctx.lineWidth=2;ctx.stroke(); }
function drawShuriken(size){ctx.fillStyle="#ff4d6d";ctx.strokeStyle="#fff";ctx.lineWidth=2;for(let i=0;i<4;i++){ctx.rotate(Math.PI/2);ctx.beginPath();ctx.moveTo(0,-size);ctx.lineTo(size*.45,0);ctx.lineTo(0,size*.34);ctx.lineTo(-size*.45,0);ctx.closePath();ctx.fill();ctx.stroke()}ctx.beginPath();ctx.arc(0,0,size*.22,0,Math.PI*2);ctx.fillStyle="#111";ctx.fill();}
function drawShield(size){ctx.beginPath();ctx.moveTo(0,-size);ctx.quadraticCurveTo(size,-size*.45,size*.65,size*.55);ctx.quadraticCurveTo(0,size*1.05,-size*.65,size*.55);ctx.quadraticCurveTo(-size,-size*.45,0,-size);ctx.closePath();ctx.fillStyle="#4dabf7";ctx.fill();ctx.strokeStyle="#d6efff";ctx.lineWidth=3;ctx.stroke();}
function drawStar(size){ctx.beginPath();for(let i=0;i<10;i++){let r=i%2?size*.45:size;let a=-Math.PI/2+i*Math.PI/5;ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r)}ctx.closePath();ctx.fillStyle="#ffac41";ctx.fill();ctx.strokeStyle="#fff3bf";ctx.stroke();}
function drawBoss(b){drawBall({...b,color:"#8b5cf6"});ctx.fillStyle="#fff";ctx.font="900 18px Arial";ctx.textAlign="center";ctx.fillText("BOSS",0,6);ctx.fillStyle="#ff4d6d";ctx.fillRect(-b.size,-b.size-18,b.size*2*(b.hp/32),8);}

function renderModes(){ ui.modeGrid.innerHTML=""; Object.entries(modes).forEach(([id,m])=>{ const btn=document.createElement("button");btn.className="mode-card"+(id===currentMode?" active":"");btn.innerHTML=`<h3>${m.name}</h3><p>${m.desc}</p><small>${m.endless?"Endless":fmt(m.time)} • ${m.strikes} strikes</small>`;btn.onclick=()=>{currentMode=id;renderModes();toast(`${m.name} selected`);};ui.modeGrid.appendChild(btn); }); }
function renderShop(){ ui.shopGrid.innerHTML=""; Object.entries(shopItems).forEach(([id,item])=>{ const owned=save.unlocked.includes(id); const btn=document.createElement("button");btn.className="shop-card"+(save.blade===id?" equipped":"");btn.innerHTML=`<h3 style="color:${item.color}">${item.name}</h3><p>${owned?"Owned":`Price: ${item.price} coins`}</p><small>${save.blade===id?"Equipped":owned?"Tap to equip":"Tap to buy"}</small>`;btn.onclick=()=>buyOrEquip(id);ui.shopGrid.appendChild(btn); }); }
function buyOrEquip(id){ const item=shopItems[id]; if(save.unlocked.includes(id)){save.blade=id;toast(`${item.name} equipped`);} else if(save.coins>=item.price){save.coins-=item.price;save.unlocked.push(id);save.blade=id;toast(`${item.name} unlocked`);} else toast("Not enough coins"); saveGame(); updateUI(); renderShop(); }

function startGame(selected=currentMode){ stopLoops(); currentMode=selected; const m=mode(); score=0;strikes=0;timeLeft=m.time;shieldTime=0;combo=0;comboTimer=0;balls=[];particles=[];mouseLines=[];boss=null;isGameStarted=true;isGamePaused=false;showScreen(null);ui.inGameUI.classList.remove("hidden"); if(m.boss) balls.push(new Ball("boss")); spawnBalls(); gameTimer=setInterval(tickTimer,1000); animate(); updateUI(); toast(m.name); }
function stopLoops(){ clearTimeout(spawnTimer);clearInterval(gameTimer);cancelAnimationFrame(animationId); }
function spawnBalls(){ if(!isGameStarted)return; if(!isGamePaused){ const m=mode(); const r=Math.random(); let type="ball"; if(r<m.bomb) type="bomb"; else if(r>1-m.shield) type="shield"; else if(r>1-m.shield-m.star) type="star"; balls.push(new Ball(type)); } const speedGrow=mode().endless?Math.max(.45,1-score/5000):1; spawnTimer=setTimeout(spawnBalls, Math.max(230, mode().spawn/diff().spawnMul*speedGrow)); }
function tickTimer(){ if(!isGameStarted||isGamePaused)return; if(timeLeft>0){timeLeft--; if(timeLeft<=0)endGame();} if(shieldTime>0)shieldTime--; if(comboTimer>0)comboTimer--; else combo=0; updateUI(); }
function animate(){ animationId=requestAnimationFrame(animate); drawBackground(); if(isGameStarted&&!isGamePaused){ updateBalls(); updateParticles(); } balls.forEach(b=>b.draw()); particles.forEach(p=>p.draw()); renderTrail(); }
function updateBalls(){ for(let i=balls.length-1;i>=0;i--){ const b=balls[i]; b.update(); if(b.y>height+150||b.x<-160||b.x>width+160){ if(b.type==="ball"&&mode().missHurts){strikes++; if(strikes>=mode().strikes){endGame();return;}} balls.splice(i,1); continue; } } }
function sliceAt(x,y){ if(!isGameStarted||isGamePaused)return; mouseLines.push({x,y,life:14}); for(let i=balls.length-1;i>=0;i--){ const b=balls[i]; if(dist(b.x,b.y,x,y)<b.size+18){ hitBall(i); } } }
function hitBall(i){ const b=balls[i]; if(!b)return; if(b.type==="bomb"){ if(shieldTime>0){shieldTime=0;addScore(8);burst(b.x,b.y,"#4dabf7",24);beep(190,.08);} else {strikes++;combo=0;burst(b.x,b.y,"#ff4d6d",32);beep(90,.13);if(strikes>=mode().strikes){balls.splice(i,1);endGame();return;} bombWarning();} balls.splice(i,1);updateUI();return; }
  if(b.type==="shield"){shieldTime=8;addScore(15);burst(b.x,b.y,"#4dabf7",24);beep(660,.07);balls.splice(i,1);updateUI();return;}
  if(b.type==="star"){addScore(35);shieldTime=Math.max(shieldTime,3);burst(b.x,b.y,"#ffac41",30);beep(780,.07);balls.splice(i,1);updateUI();return;}
  if(b.type==="boss"){b.hp--;addScore(12);burst(b.x,b.y,"#9d4edd",10);if(b.hp<=0){addScore(500);burst(b.x,b.y,"#ffac41",80);balls.splice(i,1);endGame();} updateUI();return;}
  addScore(10);burst(b.x,b.y,b.color||"#ffac41",18);beep(440,.045);balls.splice(i,1);updateUI(); }
function addScore(base){ combo++;comboTimer=3; const boost=mode().scoreBoost||1; const cb=mode().comboBoost?1.5:1; score+=Math.round(base*multiplier()*boost*cb); }
function burst(x,y,color,n){ for(let i=0;i<n;i++)particles.push(new Particle(x,y,color)); }
function updateParticles(){ for(let i=particles.length-1;i>=0;i--){particles[i].update();if(particles[i].life<=0)particles.splice(i,1);} }
function drawBackground(){ ctx.clearRect(0,0,width,height); const g=ctx.createLinearGradient(0,0,0,height);g.addColorStop(0,"#111936");g.addColorStop(1,"#05060d");ctx.fillStyle=g;ctx.fillRect(0,0,width,height);ctx.fillStyle="rgba(255,255,255,.04)";for(let i=0;i<42;i++){ctx.beginPath();ctx.arc((i*97)%width,(i*173)%height,i%3+1,0,Math.PI*2);ctx.fill();} }
function renderTrail(){ if(mouseLines.length<2)return; ctx.beginPath();ctx.moveTo(mouseLines[0].x,mouseLines[0].y);mouseLines.forEach(p=>ctx.lineTo(p.x,p.y));ctx.strokeStyle=shopItems[save.blade].color;ctx.lineWidth=6;ctx.lineCap="round";ctx.shadowColor=shopItems[save.blade].color;ctx.shadowBlur=14;ctx.stroke();ctx.shadowBlur=0; mouseLines=mouseLines.map(p=>({...p,life:p.life-1})).filter(p=>p.life>0); }
function bombWarning(){ isGamePaused=true; let c=3;ui.alertTimer.textContent=c;ui.alertTimer.classList.remove("hidden"); const t=setInterval(()=>{c--;ui.alertTimer.textContent=c;if(c<=0){clearInterval(t);ui.alertTimer.classList.add("hidden");isGamePaused=false;}},650); }
function endGame(){ if(!isGameStarted)return; isGameStarted=false;isGamePaused=false;stopLoops();ui.inGameUI.classList.add("hidden"); const coins=Math.floor(score/25)+ (currentMode==="daily"?75:0); const xp=Math.floor(score/10); save.coins+=coins;save.xp+=xp; ui.finalScore.textContent=`Final Score: ${score}`;ui.rewardText.textContent=`Coins +${coins} | XP +${xp}`; if(score>save.best){save.best=score;ui.newBest.classList.remove("hidden");}else ui.newBest.classList.add("hidden"); saveGame();updateUI();showScreen(ui.gameEnd); }
function pauseGame(){ if(!isGameStarted)return;isGamePaused=true;showScreen(ui.pausePage); }
function resumeGame(){ if(!isGameStarted)return;isGamePaused=false;ui.pausePage.classList.add("hidden"); }
function quitToMenu(){ isGameStarted=false;isGamePaused=false;stopLoops();ui.inGameUI.classList.add("hidden");showScreen(ui.startPage);drawBackground(); }
function updateUI(){ ui.score.textContent=score;ui.strikes.textContent=strikes;ui.strikeLimit.textContent=mode().strikes;ui.time.textContent=fmt(timeLeft);ui.shield.textContent=Math.ceil(shieldTime);ui.combo.textContent=multiplier();ui.modeName.textContent=mode().name;ui.bestScoreMenu.textContent=save.best;ui.coinsMenu.textContent=save.coins;ui.xpMenu.textContent=save.xp; }
function toast(text){ ui.toast.textContent=text;ui.toast.classList.remove("hidden");clearTimeout(toast.t);toast.t=setTimeout(()=>ui.toast.classList.add("hidden"),1200); }
function beep(freq,dur){ if(!ui.soundToggle.checked)return; try{const A=AudioContext||webkitAudioContext,a=new A(),o=a.createOscillator(),g=a.createGain();o.frequency.value=freq;o.connect(g);g.connect(a.destination);g.gain.setValueAtTime(.045,a.currentTime);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+dur);o.start();o.stop(a.currentTime+dur);}catch(e){} }

ui.playBtn.onclick=()=>startGame(currentMode); ui.modesBtn.onclick=()=>{renderModes();showScreen(ui.modesPage)}; ui.shopBtn.onclick=()=>{renderShop();showScreen(ui.shopPage)}; ui.dailyBtn.onclick=()=>showScreen(ui.dailyPage); ui.dailyPlayBtn.onclick=()=>{currentMode="arcade";startGame("arcade")}; ui.settingsBtn.onclick=()=>showScreen(ui.settingsPage); ui.instructionsBtn.onclick=()=>showScreen(ui.instructionsPage); ui.aboutBtn.onclick=()=>showScreen(ui.aboutPage); ui.pauseBtn.onclick=pauseGame; ui.resumeBtn.onclick=resumeGame; ui.quitBtn.onclick=quitToMenu; ui.retryBtn.onclick=()=>startGame(currentMode); ui.returnHome.onclick=quitToMenu;
ui.resetBest.onclick=()=>{ if(confirm("Reset all save data?")){save={best:0,coins:0,xp:0,unlocked:["classic"],blade:"classic"};saveGame();updateUI();renderShop();toast("Save reset");} };
document.querySelectorAll(".backBtn").forEach(b=>b.addEventListener("click",()=>showScreen(ui.startPage)));
addEventListener("resize",resizeCanvas); addEventListener("keydown",e=>{const k=e.key.toLowerCase();keys.add(k);if(k==="p")isGamePaused?resumeGame():pauseGame();}); addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));
canvas.addEventListener("pointerdown",e=>{pointerDown=true;sliceAt(e.clientX,e.clientY)}); canvas.addEventListener("pointermove",e=>{if(pointerDown||e.pointerType==="mouse")sliceAt(e.clientX,e.clientY)}); canvas.addEventListener("pointerup",()=>pointerDown=false); canvas.addEventListener("pointercancel",()=>pointerDown=false);
resizeCanvas();renderModes();renderShop();updateUI();drawBackground();
