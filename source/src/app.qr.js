// Minimal ISO/IEC 18004 QR Code SVG generator (Byte mode, EC Level L, Versions 1-10)
function makeQR(text){
  const bytes=Array.from(new TextEncoder().encode(text));
  const CAPS=[0,17,32,53,78,106,134,154,192,230,271];
  const EC_TOTAL=[0,26,44,70,100,134,172,196,242,292,346];
  const EC_PER_BLK=[0,7,10,15,20,26,18,20,24,30,18];
  const BLKS=[0,1,1,1,1,1,2,2,2,2,4];
  let ver=1;while(ver<=10&&bytes.length+2>CAPS[ver])ver++;
  if(ver>10)ver=10;
  const n=17+ver*4;
  const bits=[];const push=(v,len)=>{for(let i=len-1;i>=0;i--)bits.push((v>>i)&1)};
  push(4,4);push(bytes.length,ver<=9?8:16);
  for(const b of bytes)push(b,8);
  const dataCodewords=EC_TOTAL[ver]-EC_PER_BLK[ver]*BLKS[ver];
  const maxBits=dataCodewords*8;
  push(0,Math.min(4,maxBits-bits.length));
  while(bits.length%8)bits.push(0);
  const data=[];
  for(let i=0;i<bits.length;i+=8){let b=0;for(let j=0;j<8;j++)b=(b<<1)|bits[i+j];data.push(b)}
  let pad=0;while(data.length<dataCodewords){data.push(pad++%2?0x11:0xec)}
  const EXP=new Uint8Array(512),LOG=new Uint8Array(256);
  let x=1;for(let i=0;i<255;i++){EXP[i]=x;LOG[x]=i;x<<=1;if(x&256)x^=0x11d}
  for(let i=255;i<512;i++)EXP[i]=EXP[i-255];
  const mul=(a,b)=>a&&b?EXP[LOG[a]+LOG[b]]:0;
  const genPoly=deg=>{
    let g=[1];
    for(let i=0;i<deg;i++){
      const nxt=new Array(g.length+1).fill(0);
      for(let j=0;j<g.length;j++){nxt[j]^=g[j];nxt[j+1]^=mul(g[j],EXP[i])}
      g=nxt;
    }
    return g;
  };
  const rs=(blk,ecLen)=>{
    const g=genPoly(ecLen),rem=blk.concat(new Array(ecLen).fill(0));
    for(let i=0;i<blk.length;i++){
      const c=rem[i];if(!c)continue;
      for(let j=0;j<g.length;j++)rem[i+j]^=mul(g[j],c);
    }
    return rem.slice(blk.length);
  };
  const nb=BLKS[ver],ecLen=EC_PER_BLK[ver];
  const base=Math.floor(dataCodewords/nb),extra=dataCodewords%nb;
  const dBlks=[],eBlks=[];let pos=0;
  for(let b=0;b<nb;b++){
    const len=base+(b>=nb-extra?1:0);
    const blk=data.slice(pos,pos+len);pos+=len;
    dBlks.push(blk);eBlks.push(rs(blk,ecLen));
  }
  const codewords=[];
  for(let i=0;i<base+1;i++)for(const b of dBlks)if(i<b.length)codewords.push(b[i]);
  for(let i=0;i<ecLen;i++)for(const b of eBlks)codewords.push(b[i]);
  const allBits=[];
  for(const cw of codewords)for(let i=7;i>=0;i--)allBits.push((cw>>i)&1);
  const M=Array.from({length:n},()=>new Int8Array(n).fill(-1));
  const F=Array.from({length:n},()=>new Uint8Array(n));
  const setF=(r,c,v)=>{if(r>=0&&r<n&&c>=0&&c<n){M[r][c]=v;F[r][c]=1}};
  const finder=(r0,c0)=>{
    for(let r=-1;r<=7;r++)for(let c=-1;c<=7;c++){
      const rr=r0+r,cc=c0+c;if(rr<0||rr>=n||cc<0||cc>=n)continue;
      const on=(r>=0&&r<=6&&c>=0&&c<=6)&&(r===0||r===6||c===0||c===6||(r>=2&&r<=4&&c>=2&&c<=4));
      setF(rr,cc,on?1:0);
    }
  };
  finder(0,0);finder(0,n-7);finder(n-7,0);
  const ALIGN=[[],[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50]];
  const al=ALIGN[ver];
  for(const ar of al)for(const ac of al){
    if(F[ar][ac])continue;
    for(let r=-2;r<=2;r++)for(let c=-2;c<=2;c++){
      setF(ar+r,ac+c,(Math.abs(r)===2||Math.abs(c)===2||(r===0&&c===0))?1:0);
    }
  }
  for(let i=8;i<n-8;i++){if(!F[6][i])setF(6,i,i%2===0?1:0);if(!F[i][6])setF(i,6,i%2===0?1:0)}
  setF(n-8,8,1);
  for(let i=0;i<9;i++){if(!F[8][i])F[8][i]=2;if(!F[i][8])F[i][8]=2}
  for(let i=n-8;i<n;i++){if(!F[8][i])F[8][i]=2;if(!F[i][8])F[i][8]=2}
  if(ver>=7){
    for(let i=0;i<6;i++)for(let j=0;j<3;j++){F[i][n-11+j]=2;F[n-11+j][i]=2}
  }
  let bi=0,up=true;
  for(let col=n-1;col>=1;col-=2){
    if(col===6)col=5;
    for(let k=0;k<n;k++){
      const r=up?n-1-k:k;
      for(let dc=0;dc<2;dc++){
        const c=col-dc;
        if(!F[r][c]){M[r][c]=bi<allBits.length?allBits[bi++]:0}
      }
    }
    up=!up;
  }
  const maskFn=(m,r,c)=>[
    (r+c)%2===0,r%2===0,c%3===0,(r+c)%3===0,
    (Math.floor(r/2)+Math.floor(c/3))%2===0,
    ((r*c)%2+(r*c)%3)===0,
    (((r*c)%2+(r*c)%3)%2)===0,
    (((r+c)%2+(r*c)%3)%2)===0
  ][m];
  const fmtBits=(ec,m)=>{
    const d=(ec<<3)|m;let b=d<<10;
    for(let i=14;i>=10;i--)if((b>>i)&1)b^=0x537<<(i-10);
    return ((d<<10)|b)^0x5412;
  };
  const verBits=v=>{
    let b=v<<12;for(let i=17;i>=12;i--)if((b>>i)&1)b^=0x1f25<<(i-12);
    return (v<<12)|b;
  };
  let best=null,bestPen=1e9;
  for(let m=0;m<8;m++){
    const G=M.map((row,r)=>row.map((v,c)=>F[r][c]?v:(v^(maskFn(m,r,c)?1:0))));
    const fb=fmtBits(1,m);
    for(let k=0;k<15;k++){
      const v=(fb>>(14-k))&1;
      if(k<6)G[8][k]=v;else if(k===6)G[8][7]=v;else G[8][n-15+k]=v;
      if(k<7)G[n-1-k][8]=v;else if(k===7)G[8][8]=v;else if(k===8)G[7][8]=v;else G[14-k][8]=v;
    }
    if(ver>=7){
      const vb=verBits(ver);
      for(let i=0;i<18;i++){const v=(vb>>i)&1;G[Math.floor(i/3)][n-11+(i%3)]=v;G[n-11+(i%3)][Math.floor(i/3)]=v}
    }
    let pen=0;
    for(let r=0;r<n;r++){
      let run=1;for(let c=1;c<n;c++){if(G[r][c]===G[r][c-1])run++;else{if(run>=5)pen+=run-2;run=1}}if(run>=5)pen+=run-2;
    }
    for(let c=0;c<n;c++){
      let run=1;for(let r=1;r<n;r++){if(G[r][c]===G[r-1][c])run++;else{if(run>=5)pen+=run-2;run=1}}if(run>=5)pen+=run-2;
    }
    for(let r=0;r<n-1;r++)for(let c=0;c<n-1;c++){
      const s=G[r][c]+G[r+1][c]+G[r][c+1]+G[r+1][c+1];if(s===0||s===4)pen+=3;
    }
    if(pen<bestPen){bestPen=pen;best=G}
  }
  let paths='';
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(best[r][c])paths+=`M${c},${r}h1v1h-1z`;
  return `<svg viewBox="-2 -2 ${n+4} ${n+4}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${n+4}" height="${n+4}" fill="#fff"/><path d="${paths}" fill="#1b1a18"/></svg>`;
}
