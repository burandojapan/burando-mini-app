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
  // Find the large uninterrupted picture between UI bands in a phone screenshot.
  function photoBox(data,w,h){
    if(h<1.48*w||w<90)return null;
    function segment(values,min){
      let best=0,begin=0,end=0,start=0,gap=0;
      for(let i=0;i<values.length;i++){
        if(values[i]<min){if(++gap>Math.max(2,Math.round(w*.006)))start=i+1;continue;}
        gap=0;
        if(i+1-start>best){begin=start;end=i+1;best=end-begin;}
      }
      return [begin,end];
    }
    const rows=new Uint16Array(h),cols=new Uint16Array(w);
    const ink=i=>data[i]+data[i+1]+data[i+2]<747;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(ink((y*w+x)*4))rows[y]++;
    const [top,end]=segment(rows,.32*w);
    if(end-top<.42*w||end-top>1.55*w||top<h*.03||end>h*.97)return null;
    for(let y=top;y<end;y++)for(let x=0;x<w;x++)if(ink((y*w+x)*4))cols[x]++;
    const [left,right]=segment(cols,.38*(end-top));
    if(right-left<.38*w)return null;
    return [left,top,right-left,end-top];
  }
  // Match the server's luma grid and coarse chroma channels.
  function signature(q){
    const v=new Uint8Array(177);
    v[0]=q.ratio;
    for(const n of [12,4]){
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        let r=0,g=0,b=0,count=0;
        for(let j=round(y*20/n);j<round((y+1)*20/n);j++)
          for(let i=round(x*20/n);i<round((x+1)*20/n);i++){
            const k=(j*20+i)*3;
            r+=q.rgb[k];g+=q.rgb[k+1];b+=q.rgb[k+2];count++;
          }
        const l=(.299*r+.587*g+.114*b)/count;
        if(n===12)v[1+y*n+x]=round(l);
        else{
          v[145+y*n+x]=clamp(round(128+.564*(b/count-l)),0,255);
          v[161+y*n+x]=clamp(round(128+.713*(r/count-l)),0,255);
        }
      }
    }
    return v;
  }
  function compare(a,b){
    let raw=0,mirror=0,chroma=0,flipped=0,ma=0,mb=0,aa=0,bb=0,ab=0,rev=0;
    for(let i=1;i<=144;i++){
      const x=a[i],y=b[i],z=b[i+11-2*((i-1)%12)];
      raw+=Math.abs(x-y);mirror+=Math.abs(x-z);
      ma+=x;mb+=y;aa+=x*x;bb+=y*y;ab+=x*y;rev+=x*z;
    }
    for(let i=145;i<177;i++){
      chroma+=Math.abs(a[i]-b[i]);flipped+=Math.abs(a[i]-b[i+3-2*((i-145)%4)]);
    }
    const delta=Math.abs(a[0]-b[0])/255;
    const pixel=Math.min(raw,mirror)/36720,c=Math.min(chroma,flipped)/4096;
    const scale=Math.sqrt(Math.max(1,(aa-ma*ma/144)*(bb-mb*mb/144)));
    const shape=1-clamp((Math.max(ab,rev)-ma*mb/144)/scale,0,1);
    return Math.min(pixel*1.32+.45*c+.18*delta, .19*shape+.50*pixel+.32*c+.1*delta);
  }
  function sampleBytes(s){
    if(typeof s!=='string'||s.length!==236)return null;
    try{
      const raw=atob(s);if(raw.length!==177)return null;
      const v=new Uint8Array(177);
      for(let i=0;i<177;i++)v[i]=raw.charCodeAt(i);
      return v;
    }catch{return null;}
  }
  async function rank(query,items,grids,group,signal,progress=()=>{},views=new Map()){
    const candidates=items.filter(p=>p.active!==false&&inCategory(p,group));
    const scores=[],key=signature(query),previews=new Map();
    // Also compare a center crop for product shots with extra margins.
    const crop=new Uint8Array(1200);
    for(let y=0;y<20;y++)for(let x=0;x<20;x++){
      const offset=3*((2+Math.floor(y*.8))*20+2+Math.floor(x*.8));
      crop.set(query.rgb.subarray(offset,offset+3),3*(y*20+x));
    }
    const zoom=describe(crop,query.ratio),altKey=zoom.uniform?null:signature(zoom);
    const scoreView=v=>Math.min(compare(key,v),altKey?compare(altKey,v)+.018:Infinity);
    let checked=0,photos=0;
    for(let i=0;i<candidates.length;i++){
      if(signal.aborted)throw new DOMException('Cancelled','AbortError');
      const p=candidates[i],sample=unpack(grids.get(p.id));
      let score=Infinity;
      if(sample&&!sample.uniform){
        score=Math.min(distance(query,sample),scoreView(signature(sample)));
        photos++;
      }
      for(const raw of views.get(p.id)||[]){
        const tagged=typeof raw==='string'&&raw.length===238;
        const slot=tagged?Number(raw.slice(0,2)):0;
        const alt=sampleBytes(tagged?raw.slice(2):raw);
        if(alt){
          photos++;
          const d=scoreView(alt);
          if(d<score){
            score=d;
            previews.delete(p.id);
            if(slot>0&&p.images?.[slot]&&Object.values(p.color_images||{}).includes(p.images[slot])){
              previews.set(p.id,p.images[slot]);
            }
          }
        }
      }
      if(Number.isFinite(score)){checked++;scores.push([p.id,score]);}
      if((i+1)%100===0){
        progress(i+1,candidates.length);await new Promise(r=>setTimeout(r,0));
      }
    }
    scores.sort((a,b)=>a[1]-b[1]);
    const best=scores[0]?.[1]??1;
    const ids=scores.filter(([,d],i)=>i<12||d<=best+.13).slice(0,36).map(([id])=>id);
    return {ids,checked,total:candidates.length,photos,best,previews};
  }
  window.VisualMatch={fromCanvas,unpack,distance,rank,inCategory,photoBox,signature,compare};
})();