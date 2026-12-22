// Death sheets of the wizard, priest and archer: one row of 5 frames of 32x24, like the paladin's.
//   node tools/sprites/gen-heroes-death.mjs
import { OUT, ROOT, sharp } from './env.mjs'
const [W,H,OX,OY,N]=[32,24,8,8,5], MS=[140,180,120,140,100]
const hex=(h)=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)).concat(255)
const [b,B]=[hex('5c0808'),hex('8a0c0c')]
const gold=([r,g,bl])=>r>=0xc0&&g>=0x5a&&bl<0x12
const grey=([r,g,bl])=>r===0x52&&g===0x52&&bl===0x52
const HEROES={
  wizard:{held:()=>false,flat:[1,4,11,14],bodyX:8,pool:[-1,18]},
  priest:{held:(x,y,p)=>x<=5&&gold(p),fill:(x,y)=>x>=4&&y<=9?hex('9d2809'):null,flat:[1,2,3,14],bodyX:11,pool:[2,21],heldX:-2},
  archer:{held:(x,y,p)=>grey(p)||(x<=2&&y>=6&&y<=9&&p[0]===0x21),flat:[3,12],bodyX:9,pool:[0,19],heldX:-3,tilt:[0,-90]},
}
const blank=()=>Array.from({length:H},()=>Array(W).fill(null))
const set=(img,x,y,p)=>{const[a,c]=[x+OX,y+OY];if(p&&a>=0&&a<W&&c>=0&&c<H)img[c][a]=p}
const each=(src,fn)=>src.forEach((r,y)=>r.forEach((p,x)=>p&&fn(x,y,p)))
/** `src` turned clockwise by `deg`, centred on `cx` and resting on the ground. */
function turned(img,src,deg,cx){
  const a=deg*Math.PI/180,px=[]
  for(let Y=-20;Y<20;Y++)for(let X=-20;X<20;X++){
    const x=Math.round(X*Math.cos(a)+Y*Math.sin(a)+7.5),y=Math.round(-X*Math.sin(a)+Y*Math.cos(a)+7.5)
    if(src[y]?.[x])px.push([X,Y,src[y][x]])
  }
  if(!px.length)return
  const low=Math.max(...px.map(p=>p[1])),xs=px.map(p=>p[0]),mid=Math.round((Math.min(...xs)+Math.max(...xs))/2)
  for(const[X,Y,p]of px)set(img,X-mid+cx,Y-low+15,p)
}
/** Without some columns: a body lying down is thinner than one standing. */
const flatten=(src,cols)=>src.map(r=>{const k=r.filter((_,x)=>!cols.includes(x));return[...k,...cols.map(()=>null)]})
const pool=(img,[x0,x1],big)=>{
  const row=(y,a,z)=>{for(let x=a;x<=z;x++)set(img,x,y,x===a||x===z?b:B)}
  if(big){for(let x=x0+3;x<=x1-3;x++)set(img,x,13,b);row(14,x0+1,x1-1);row(15,x0,x1)}
  else{row(14,x0+6,x1-5);row(15,x0+4,x1-3)}
}
async function sheet(id){
  const h=HEROES[id],raw=await sharp(`${ROOT}public/assets/sprites/heroes__${id}.png`).ensureAlpha().raw().toBuffer()
  const parts=(f)=>{
    const body=[],held=[]
    for(let y=0;y<16;y++){body.push([]);held.push([]);for(let x=0;x<16;x++){
      const i=((f*16+y)*16+x)*4,p=raw[i+3]<128?null:[...raw.subarray(i,i+3),255],isHeld=p&&h.held(x,y,p)
      held[y].push(isHeld?p:null);body[y].push(isHeld?h.fill?.(x,y)??null:p)
    }}
    return{body,held}
  }
  const half=parts(1),shut=parts(2),f=[0,1,2,3,4].map(blank)
  each(half.body,(x,y,p)=>set(f[0],x+(y<8?1:0),y,p))
  each(half.held,(x,y,p)=>set(f[0],x-1,y,p))
  turned(f[1],shut.held,h.tilt?.[0]??-25,(h.heldX??0)+2)
  each(shut.body,(x,y,p)=>{if(y>=9&&y<=13)set(f[1],x,y+2,p)})
  each(shut.body,(x,y,p)=>{if(y<9)set(f[1],x+1,y+4,p)})
  turned(f[2],shut.held,h.tilt?.[1]??-65,(h.heldX??0)+1)
  turned(f[2],shut.body,48,h.bodyX)
  for(const k of[3,4]){
    pool(f[k],h.pool,k===4)
    turned(f[k],shut.held,-90,h.heldX??0)
    turned(f[k],flatten(shut.body,h.flat),90,h.bodyX)
  }
  const buf=Buffer.alloc(W*N*H*4)
  f.forEach((img,i)=>img.forEach((l,y)=>l.forEach((p,x)=>{if(p)buf.set(p,(y*W*N+i*W+x)*4)})))
  const png=await sharp(buf,{raw:{width:W*N,height:H,channels:4}}).png().toBuffer()
  await sharp(png).toFile(`${ROOT}public/assets/heroes/${id}_death.png`)
  return png
}
const tile=await sharp(ROOT+'public/assets/terrains/crypt/floors.png').extract({ left: 0, top: 0, width: 20, height: 20 }).resize(16,16,{kernel:'nearest'}).png().toBuffer()
const floor=async(w,h,layers,k)=>{const a=await sharp({create:{width:w,height:h,channels:4,background:'#000'}}).composite([{input:tile,tile:true,gravity:'northwest'},...layers]).png().toBuffer();return sharp(a).resize(w*k,h*k,{kernel:'nearest'}).png().toBuffer()}
const sheets=[];for(const id of Object.keys(HEROES))sheets.push(await sheet(id))
await sharp(await floor(W*N,H*3,sheets.map((input,i)=>({input,left:0,top:i*H})),8)).toFile(OUT+'deaths_x8.png')
const frames=[]
for(let i=0;i<N;i++)frames.push(await floor(W*3,H,await Promise.all(sheets.map(async(s,k)=>({input:await sharp(s).extract({left:i*W,top:0,width:W,height:H}).toBuffer(),left:k*W,top:0}))),8))
await sharp(frames,{join:{animated:true}}).gif({delay:[...MS.slice(0,4),1500],loop:0}).toFile(OUT+'deaths_preview.gif')
console.log('ok')
