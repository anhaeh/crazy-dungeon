// Paladin death: one row of 5 frames of 32x24 (stagger, knees, falling, down, down + blood), feet line at the bottom.
//   node tools/sprites/gen-paladin-death.mjs
import { OUT, ROOT, sharp } from './env.mjs'
const [W,H,OX,OY,N]=[32,24,8,8,5]
const C={s:'5d5d6a',v:'8a8a98',g:'00010f',b:'5c0808',B:'8a0c0c',e:'353535',f:'4b4b4b',d:'242424'}
const rgba=(c)=>[0,2,4].map(i=>parseInt(C[c].slice(i,i+2),16)).concat(255)
const strip=await sharp(ROOT+'public/assets/sprites/heroes__paladin.png').ensureAlpha().raw().toBuffer()
const frame=(f)=>Array.from({length:16},(_,y)=>Array.from({length:16},(_,x)=>{const i=((f*16+y)*16+x)*4;return strip[i+3]<128?null:[...strip.subarray(i,i+3),255]}))
const [half,shut]=[frame(1),frame(2)]
const isShield=(x,y)=>x<=3&&y>=8, isSword=(x,y)=>x>=13||(x===12&&y>=10), isBody=(x,y)=>!isShield(x,y)&&!isSword(x,y)
const blank=()=>Array.from({length:H},()=>Array(W).fill(null))
const set=(img,x,y,p)=>{const[a,b]=[x+OX,y+OY];if(p&&a>=0&&a<W&&b>=0&&b<H)img[b][a]=p}
const each=(src,pick,fn)=>src.forEach((r,y)=>r.forEach((p,x)=>{if(p&&pick(x,y))fn(x,y,p)}))
const run=(img,y,x,str)=>[...str].forEach((c,i)=>c!=='.'&&set(img,x+i,y,rgba(c)))
const line=(img,x0,y0,x1,y1,c)=>{const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0));for(let i=0;i<=n;i++)set(img,Math.round(x0+(x1-x0)*i/n),Math.round(y0+(y1-y0)*i/n),rgba(c))}
/** Body turned clockwise by `deg` around its feet, moved so it rests on the ground. */
function turned(img,deg,cx){
  const a=deg*Math.PI/180,px=[]
  for(let Y=-20;Y<20;Y++)for(let X=-20;X<20;X++){
    const x=Math.round(X*Math.cos(a)+Y*Math.sin(a)+7.5),y=Math.round(-X*Math.sin(a)+Y*Math.cos(a)+7.5)
    const p=shut[y]?.[x];if(p&&isBody(x,y))px.push([X,Y,p])
  }
  const low=Math.max(...px.map(p=>p[1])),xs=px.map(p=>p[0]),mid=Math.round((Math.min(...xs)+Math.max(...xs))/2)
  for(const[X,Y,p]of px)set(img,X-mid+cx,Y-low+15,p)
}
const shieldDown=(img,x)=>{run(img,13,x+1,'fff');run(img,14,x,'feeef');run(img,15,x+1,'ddd')}
const swordDown=(img,x)=>{run(img,15,x,'gg');run(img,14,x+2,'g');run(img,15,x+2,'gvvvvsss')}
const pool=(img,x0,x1)=>{run(img,13,x0+3,'b'.repeat(Math.max(0,x1-x0-5)));run(img,14,x0+1,'b'+'B'.repeat(x1-x0-3)+'b');run(img,15,x0,'b'+'B'.repeat(x1-x0-1)+'b')}

const f=[0,1,2,3,4].map(blank)
// 0: hit, leaning back, grip loosening
each(half,(x,y)=>isBody(x,y)||isShield(x,y),(x,y,p)=>set(f[0],x+(y<8?1:0),y,p))
each(half,isSword,(x,y,p)=>set(f[0],x+1,y+1,p))
// 1: on his knees, head hanging, sword falling
each(shut,(x,y)=>isShield(x,y),(x,y,p)=>set(f[1],x-1,y+1,p))
each(shut,(x,y)=>isBody(x,y)&&y>=9&&y<=13,(x,y,p)=>set(f[1],x,y+2,p))
each(shut,(x,y)=>isBody(x,y)&&y<9,(x,y,p)=>set(f[1],x+1,y+4,p))
line(f[1],15,12,21,7,'v');line(f[1],14,11,16,14,'g')
// 2: tipping over
shieldDown(f[2],-5);turned(f[2],48,8);swordDown(f[2],14)
// 3-4: on the ground
pool(f[3],4,14);shieldDown(f[3],-6);turned(f[3],90,6);swordDown(f[3],15)
pool(f[4],-2,19);shieldDown(f[4],-6);turned(f[4],90,6);swordDown(f[4],15)

const buf=Buffer.alloc(W*N*H*4)
f.forEach((img,i)=>img.forEach((l,y)=>l.forEach((p,x)=>{if(p)buf.set(p,(y*W*N+i*W+x)*4)})))
const png=await sharp(buf,{raw:{width:W*N,height:H,channels:4}}).png().toBuffer()
await sharp(png).toFile(ROOT+'public/assets/heroes/paladin_death.png')
const tile=await sharp(ROOT+'public/assets/terrains/crypt/floors.png').extract({ left: 0, top: 0, width: 20, height: 20 }).resize(16,16,{kernel:'nearest'}).png().toBuffer()
const floor=async(w,h,layers,k,file)=>{const a=await sharp({create:{width:w,height:h,channels:4,background:'#000'}}).composite([{input:tile,tile:true,gravity:'northwest'},...layers]).png().toBuffer();await sharp(a).resize(w*k,h*k,{kernel:'nearest'}).png().toFile(OUT+file)}
await floor(W*N,H,[{input:png}],8,'death_x8.png')
for(let i=0;i<N;i++)await floor(W,H,[{input:await sharp(png).extract({left:i*W,top:0,width:W,height:H}).toBuffer()}],8,`death_${i}.png`)
console.log('ok')
