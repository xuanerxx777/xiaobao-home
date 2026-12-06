/* U²-NetP foreground segmentation. Runs locally; no photo upload. */
'use strict';
let sessionPromise=null;
let queue=Promise.resolve();
const ROOT=new URL('.',self.location.href);
const report=(id,phase,progress,detail)=>self.postMessage({id,phase,progress,detail});
async function resource(name,id,start,end){
  const url=new URL(name,ROOT).href;
  let cache=null,response;
  try{cache=await caches.open('xiaobao-ai-u2netp-1');response=await cache.match(url)}catch{}
  if(!response){response=await fetch(url,{cache:'force-cache'});if(!response.ok)throw Error('AI 模型下载失败，请检查网络后重试');if(cache)cache.put(url,response.clone()).catch(()=>{})}
  const size=Number(response.headers.get('content-length'))||({"u2netp.onnx":4574861,"ort-wasm-simd-threaded.wasm":12000000}[name]||1);
  if(!response.body)return response.arrayBuffer();
  const reader=response.body.getReader(),chunks=[];let bytes=0;
  while(true){const {done,value}=await reader.read();if(done)break;chunks.push(value);bytes+=value.length;report(id,'loading',start+(end-start)*Math.min(1,bytes/size),'首次加载后会自动缓存')}
  const out=new Uint8Array(bytes);let at=0;for(const part of chunks){out.set(part,at);at+=part.length}return out.buffer;
}
async function engine(id){
  if(sessionPromise)return sessionPromise;
  sessionPromise=(async()=>{
    report(id,'loading',2,'正在载入本机 AI 引擎');
    importScripts(new URL('ort.wasm.min.js',ROOT).href);
    const wasm=await resource('ort-wasm-simd-threaded.wasm',id,3,36);
    const model=await resource('u2netp.onnx',id,36,65);
    ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
    ort.env.wasm.wasmPaths={mjs:new URL('ort-wasm-simd-threaded.mjs',ROOT).href,wasm:URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}))};
    report(id,'loading',68,'正在初始化主体分割模型');
    return ort.InferenceSession.create(model,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
  })().catch(e=>{sessionPromise=null;throw e});
  return sessionPromise;
}
function inputTensor(rgba,w,h){
  const S=320,plane=S*S,out=new Float32Array(plane*3),mean=[.485,.456,.406],std=[.229,.224,.225];
  let max=1;for(let k=0;k<rgba.length;k+=4)max=Math.max(max,rgba[k],rgba[k+1],rgba[k+2]);
  for(let y=0;y<S;y++){const fy=(y+.5)*h/S-.5,y0=Math.max(0,Math.floor(fy)),y1=Math.min(h-1,y0+1),dy=Math.max(0,fy-y0);
    for(let x=0;x<S;x++){const fx=(x+.5)*w/S-.5,x0=Math.max(0,Math.floor(fx)),x1=Math.min(w-1,x0+1),dx=Math.max(0,fx-x0),j=y*S+x;
      for(let c=0;c<3;c++){const a=rgba[(y0*w+x0)*4+c]*(1-dx)+rgba[(y0*w+x1)*4+c]*dx,b=rgba[(y1*w+x0)*4+c]*(1-dx)+rgba[(y1*w+x1)*4+c]*dx;out[c*plane+j]=((a*(1-dy)+b*dy)/max-mean[c])/std[c]}
    }
  }
  return new ort.Tensor('float32',out,[1,3,S,S]);
}
function mainSubject(values,w,h){
  let min=Infinity,max=-Infinity;for(const n of values){min=Math.min(min,n);max=Math.max(max,n)}
  const alpha=new Uint8ClampedArray(w*h),span=Math.max(1e-6,max-min);
  for(let i=0;i<alpha.length;i++)alpha[i]=Math.round(Math.max(0,Math.min(1,(values[i]-min)/span))*255);
  const seen=new Uint8Array(w*h),list=new Int32Array(w*h);let best=[],score=0;
  for(let i=0;i<alpha.length;i++){if(seen[i]||alpha[i]<100)continue;let head=0,tail=0;list[tail++]=i;seen[i]=1;let sx=0,sy=0;
    while(head<tail){const p=list[head++],x=p%w,y=Math.floor(p/w);sx+=x;sy+=y;const ns=[];if(x>0)ns.push(p-1);if(x<w-1)ns.push(p+1);if(y>0)ns.push(p-w);if(y<h-1)ns.push(p+w);for(const n of ns)if(!seen[n]&&alpha[n]>=100){seen[n]=1;list[tail++]=n}}
    const distance=Math.hypot(sx/tail/w-.5,sy/tail/h-.5),candidate=tail*(1-.55*distance);
    if(candidate>score){score=candidate;best=Array.from(list.subarray(0,tail))}
  }
  if(best.length<alpha.length*.004)throw Error('没有识别到清晰主体，请换张照片或让小狗更靠近镜头');
  const keep=new Uint8Array(w*h);for(const p of best){const x=p%w,y=Math.floor(p/w);for(let yy=Math.max(0,y-3);yy<=Math.min(h-1,y+3);yy++)for(let xx=Math.max(0,x-3);xx<=Math.min(w-1,x+3);xx++)keep[yy*w+xx]=1}
  let transparent=0,solid=0;for(let i=0;i<alpha.length;i++){if(!keep[i])alpha[i]=0;if(alpha[i]<18)transparent++;if(alpha[i]>180)solid++}
  if(transparent<alpha.length*.015||solid<alpha.length*.003)throw Error('主体与背景区分不清晰，请调整拍摄范围后重试');
  return alpha;
}
async function run(job){const {id,width,height}=job;try{
  const model=await engine(id);report(id,'recognizing',74,'正在识别主体轮廓');
  const input=inputTensor(new Uint8ClampedArray(job.rgba),width,height);
  const output=await model.run({[model.inputNames[0]]:input});
  report(id,'refining',94,'正在整理透明边缘');
  const matte=output[model.outputNames[0]],dims=matte.dims,w=dims.at(-1),h=dims.at(-2),alpha=mainSubject(matte.data,w,h);
  input.dispose?.();for(const tensor of Object.values(output))tensor.dispose?.();
  self.postMessage({id,phase:'done',progress:100,width:w,height:h,alpha:alpha.buffer},[alpha.buffer]);
}catch(error){self.postMessage({id,phase:'error',message:error.message||String(error)})}}
self.onmessage=e=>{if(e.data?.type==='segment')queue=queue.then(()=>run(e.data))};
