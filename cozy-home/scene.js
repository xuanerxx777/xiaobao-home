// First visual prototype: a high fidelity room render with touch parallax.
// Hardware and free-orbit 3D are deliberately not represented as connected.
export function createMobileScene({stage,image}){
  let source='home',start=null,moved=false,resetTimer;
  const frame=document.createElement('div');frame.className='wall-memory';frame.hidden=true;frame.innerHTML='<img alt="挂在小屋里的新回忆">';stage.insertBefore(frame,stage.querySelector('#scene-hotspots'));
  function point(x,y){
    const iw=image.naturalWidth||1024,ih=image.naturalHeight||1536,w=stage.clientWidth,h=stage.clientHeight;
    const scale=Math.max(w*1.04/iw,h*1.04/ih),sw=iw*scale,sh=ih*scale;
    return {x:x*sw-(sw-w)/2,y:y*sh-(sh-h)*.53,scale};
  }
  function project(){
    const memory=point(.205,.32),care=point(.15,.48),water=point(.78,.67),pet=point(.48,.62),picture=point(.174,.35);
    const m=stage.querySelector('.memory-pin');m.style.left=`${memory.x-15}px`;m.style.top=`${memory.y-18}px`;
    const c=stage.querySelector('.care-pin');c.style.left=`${care.x-14}px`;c.style.top=`${care.y-18}px`;
    const d=stage.querySelector('.device-tag');d.style.left=`${Math.min(water.x-50,stage.clientWidth-125)}px`;d.style.top=`${water.y+8}px`;d.style.right='auto';d.style.bottom='auto';
    const p=stage.querySelector('.pet-touch');p.style.left=`${pet.x-stage.clientWidth*.17}px`;p.style.top=`${pet.y-stage.clientHeight*.09}px`;
    frame.style.left=`${picture.x}px`;frame.style.top=`${picture.y}px`;frame.style.width=`${82*picture.scale}px`;frame.style.height=`${110*picture.scale}px`;
  }
  const observer=new ResizeObserver(project);observer.observe(stage);image.addEventListener('load',project);project();
  function clear(){stage.style.setProperty('--pan-x','0px');stage.style.setProperty('--pan-y','0px');}
  stage.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;start={x:e.clientX,y:e.clientY};moved=false;clearTimeout(resetTimer);});
  stage.addEventListener('pointermove',e=>{if(!start)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;if(Math.hypot(dx,dy)>6)moved=true;stage.style.setProperty('--pan-x',`${Math.max(-7,Math.min(7,dx*.06))}px`);stage.style.setProperty('--pan-y',`${Math.max(-4,Math.min(4,dy*.035))}px`);});
  stage.addEventListener('pointerup',()=>{start=null;resetTimer=setTimeout(clear,400);});
  stage.addEventListener('pointercancel',()=>{start=null;clear();});
  stage.addEventListener('click',e=>{if(moved&&!e.target.closest('button')){e.preventDefault();moved=false;}});
  return {
    setMode(value){stage.dataset.mode=value;},
    setVisible(){},
    setNight(value){stage.classList.toggle('night',value);},
    setTheme(value){stage.classList.toggle('theme-mint',value==='mint');stage.classList.toggle('theme-peach',value==='peach');},
    reset:clear,
    react(){stage.style.setProperty('--room-zoom','1.018');setTimeout(()=>stage.style.setProperty('--room-zoom','1'),1700);},
    setCameraSource(value){source=value;},
    closeCamera(){},
    makeSticker(){return 'assets/buding-sticker.png';},
    capture(){
      const feed=document.querySelector('.camera-feed-art');const img=feed?.complete&&feed.naturalWidth?feed:image;
      const c=document.createElement('canvas'),ratio=Math.min(1,900/Math.max(img.naturalWidth,img.naturalHeight));
      c.width=Math.round(img.naturalWidth*ratio);c.height=Math.round(img.naturalHeight*ratio);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.87);
    },
    setMemoryPhoto(url){frame.querySelector('img').src=url;frame.hidden=false;stage.querySelector('.memory-pin>span:last-child').textContent='新回忆已上墙';},
    destroy(){observer.disconnect();}
  };
}
