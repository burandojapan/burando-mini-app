/* Public 20×20 grids are downloaded only for a photo search. The user's
   image and all comparisons stay inside the browser. */
(() => {
  'use strict';
  const N=20,S=12,round=Math.round;
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
  function unpack(grid){
    if(typeof grid!=='string'||grid.length!==1604)return;
    let s;
    try{s=atob(grid);}catch{return;}
    if(s.length!==1201||!s.charCodeAt(0)||s.charCodeAt(0)===255)return;
    const rgb=new Uint8Array(1200);
    for(let i=0;i<1200;i++)rgb[i]=s.charCodeAt(i+1);
    return describe(rgb,s.charCodeAt(0));
  }
  function describe(rgb,ratio){
    // Estimate the backdrop from the perimeter, not from the brightest pixel.
    const edge=[[],[],[]];
    for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(x===0||y===0||x===N-1||y===N-1){
      for(let k=0;k<3;k++)edge[k].push(rgb[3*(x+N*y)+k]);
    }
    const bg=edge.map(a=>a.sort((x,y)=>x-y)[a.length>>1]);
    const weights=new Float32Array(N*N),rows=new Int16Array(N),cols=new Int16Array(N);
    let covered=0, border=0,low=255,high=0;
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const i=y*N+x,j=i*3,r=rgb[j],g=rgb[j+1],b=rgb[j+2];
      const light=(r+g*2+b)/4;
      low=Math.min(low,light);high=Math.max(high,light);
      const delta=Math.max(Math.abs(r-bg[0]),Math.abs(g-bg[1]),Math.abs(b-bg[2]));
      weights[i]=clamp((delta-9)/28,0,1);
      if(weights[i]>.48){
        rows[y]++;cols[x]++;covered++;
        if(!x||!y||x===N-1||y===N-1)border++;
      }
    }
    const uniform=high-low<9;
    const isolated=covered>5 && covered<365 && border<36;
    const limits=a=>{
      const first=a.findIndex(v=>v>=2);
      let last=N-1;while(last>first&&a[last]<2)last--;
      return isolated&&first>=0&&last>first?[first,last+1]:[0,N];
    };
    const [x0,x1]=limits(cols),[y0,y1]=limits(rows);
    const aspect=Math.log((ratio/(255-ratio))*(x1-x0)/(y1-y0));
    const cells=new Float32Array(S*S*4),hist=new Float32Array(24);
    let mass=0;
    for(let y=0;y<S;y++)for(let x=0;x<S;x++){
      const sx=Math.floor(x0+(x+.5)*(x1-x0)/S),sy=Math.floor(y0+(y+.5)*(y1-y0)/S);
      const src=sy*N+sx, dst=(y*S+x)*4, w=isolated?weights[src]:1;
      cells[dst+3]=w;
      for(let k=0;k<3;k++){
        const value=rgb[src*3+k],v=value*7/255,bin=Math.floor(v);
        cells[dst+k]=(value*w+255*(1-w))/255;
        hist[k*8+bin]+=w*(1-v+bin);
        if(bin<7)hist[k*8+bin+1]+=w*(v-bin);
      }
      mass+=w;
    }
    for(let i=0;i<hist.length;i++)hist[i]/=Math.max(1,mass);
    return {rgb,ratio,aspect,cells,hist,isolated,uniform};
  }
  function distance(a,b){
    let color=0,raw=0,direct=0,flipped=0;
    for(let i=0;i<a.hist.length;i++)color+=Math.abs(a.hist[i]-b.hist[i]);
    for(let i=0;i<a.rgb.length;i++)raw+=Math.abs(a.rgb[i]-b.rgb[i]);
    const u=a.cells,v=b.cells;
    for(let y=0;y<S;y++)for(let x=0;x<S;x++){
      const p=(y*S+x)*4,q=(y*S+S-x-1)*4;
      for(let k=0;k<4;k++){
        const weight=k===3?(a.isolated&&b.isolated?1.8:.22):1;
        direct+=Math.abs(u[p+k]-v[p+k])*weight;
        flipped+=Math.abs(u[p+k]-v[q+k])*weight;
      }
    }
    const aligned=Math.min(direct,flipped+1)/(S*S*4.8);
    const aspect=Math.min(1,Math.abs(a.aspect-b.aspect)/1.5);
    // Retain near-pixel matches while allowing a mirrored view or different margins.
    const plain=raw/(1200*255)+Math.abs(a.ratio-b.ratio)/510;
    const normalized=.52*aligned+.24*(color/6)+.17*aspect+.07*plain;
    return Math.min(plain*1.5,normalized);
  }
  function fromCanvas(canvas){
    const small=document.createElement('canvas');
    small.width=N;small.height=N;
    const ctx=small.getContext('2d',{willReadFrequently:true});
    ctx.imageSmoothingQuality='high';ctx.fillStyle='#fff';ctx.fillRect(0,0,N,N);
    ctx.drawImage(canvas,0,0,N,N);
    const data=ctx.getImageData(0,0,N,N).data,rgb=new Uint8Array(1200);
    for(let i=0,j=0;i<data.length;i+=4){rgb[j++]=data[i];rgb[j++]=data[i+1];rgb[j++]=data[i+2];}
    return describe(rgb,clamp(round(255*canvas.width/(canvas.width+canvas.height)),1,254));
  }
  function inCategory(p,group){
    if(group==='shoes')return ['oncloud','shoes'].includes(p.category);
    if(group==='clothes')return ['clothing','clothes'].includes(p.category);
    return !group||p.category===group;
  }
  async function rank(query,items,grids,group,signal,progress=()=>{}){
    const candidates=items.filter(p=>p.active!==false&&inCategory(p,group));
    const scores=[],seen=new Set();
    let checked=0;
    for(let i=0;i<candidates.length;i++){
      if(signal.aborted)throw new DOMException('Cancelled','AbortError');
      const p=candidates[i],grid=grids.get(p.id);
      if(grid){
        const sample=unpack(grid);
        if(sample&&!sample.uniform){checked++;scores.push([p.id,distance(query,sample),grid]);}
      }
      if((i+1)%120===0){
        progress(i+1,candidates.length);
        await new Promise(r=>setTimeout(r,0));
      }
    }
    const ids=[];
    scores.sort((a,b)=>a[1]-b[1]);
    const cutoff=Math.min(.35,(scores[0]?.[1]??0)+.16);
    for(const [id,d,grid] of scores){
      if(d>cutoff||ids.length===24)break;
      if(!seen.has(grid)){seen.add(grid);ids.push(id);}
    }
    return {ids,checked,total:candidates.length};
  }
  window.VisualMatch={fromCanvas,unpack,distance,rank,inCategory};
})();
