export type HeadFrame={yaw:number|null;pitch?:number|null;gazeX?:number|null;gazeY?:number|null;noseY?:number|null;at:number;status?:'camera-ended'|'camera-error'|'worker-error'|'stopped'};
export type HeadSource={subscribe:(fn:(frame:HeadFrame)=>void)=>()=>void;start:()=>Promise<void>;stop:()=>void};

export function notifyHeadClosed(emit:(frame:HeadFrame)=>void,at:number,status:HeadFrame['status'],close:()=>void):void {
 emit({yaw:null,at,status});close();
}

export function yawFromMatrix(matrix:ArrayLike<number>):number|null {
 if(matrix.length!==16)return null;
 const x=Number(matrix[8]),z=Number(matrix[10]);
 if(!Number.isFinite(x)||!Number.isFinite(z)||Math.hypot(x,z)<1e-6)return null;
 return Math.atan2(x,z)*180/Math.PI;
}

// An optional visible video element doubles as the camera preview. Keeping the
// playing video in the document avoids detached-video stalls on mobile browsers.
export function createFaceSource(preview?:HTMLVideoElement):HeadSource {
 const listeners=new Set<(frame:HeadFrame)=>void>();let stream:MediaStream|undefined,worker:Worker|undefined,video:HTMLVideoElement|undefined,raf=0,generation=0,closed=false,busy=false,stopping=false;
 const emit=(frame:HeadFrame)=>{if(!closed)for(const fn of listeners)fn(frame)};
 const stop=(status:HeadFrame['status']='stopped')=>{
  if(closed||stopping)return;
  stopping=true;generation++;cancelAnimationFrame(raf);raf=0;busy=false;
  worker?.terminate();worker=undefined;
  if(video){video.pause();video.srcObject=null}
  video=undefined;
  const active=stream;stream=undefined;
  active?.getTracks().forEach(track=>track.stop());
  notifyHeadClosed(emit,performance.now(),status,()=>{closed=true;stopping=false});
 };
 const start=async()=>{
  if(stream)return;
  closed=false;stopping=false;const run=++generation;
  try {
   const acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'user'},width:{ideal:640},height:{ideal:480}},audio:false});
   if(run!==generation||closed){acquired.getTracks().forEach(track=>track.stop());return}
   stream=acquired;
   const media=preview??document.createElement('video');
   media.muted=true;media.playsInline=true;media.autoplay=true;media.srcObject=stream;
   video=media;
   worker=new Worker(new URL('vision/face.worker.js',document.baseURI));
   const active=worker;
   await new Promise<void>((resolve,reject)=>{
    let initialized=false;
    const timeout=window.setTimeout(()=>reject(new Error('Face model initialization timed out')),30000);
    active.onmessage=e=>{
     if(run!==generation||closed)return;
     if(e.data.type==='ready'){initialized=true;clearTimeout(timeout);resolve();return}
     if(e.data.type==='error'){
      if(initialized){void stop('worker-error');return}
      clearTimeout(timeout);reject(new Error(e.data.message||'Face model initialization failed'));return;
     }
     if(e.data.type==='frame'){busy=false;emit(e.data as HeadFrame)}
    };
    active.onerror=()=>{clearTimeout(timeout);reject(new Error('Face worker failed to load'))};
    active.postMessage({type:'init',base:new URL('vision/',document.baseURI).href});
   });
   if(run!==generation||closed)return;
   active.onerror=()=>{if(run===generation)void stop('worker-error')};
   await video.play();
   if(run!==generation||closed||!video)return;
   let lastFrameMs=0;
   const FRAME_INTERVAL_MS=100; // ~10 fps: prevents detector backlog on slower devices
   const frame=()=>{
    if(run!==generation||closed||!video||!worker)return;
    const now=performance.now();
    if(!busy&&video.readyState>=2&&video.videoWidth>0&&now-lastFrameMs>=FRAME_INTERVAL_MS){
     lastFrameMs=now;
     busy=true;
     void createImageBitmap(video).then(image=>{
      if(run!==generation||closed||!worker){image.close();busy=false;return}
      worker.postMessage({type:'frame',image,at:now},[image]);
     }).catch(()=>{busy=false});
    }
    raf=requestAnimationFrame(frame);
   };
   frame();
   stream.getVideoTracks().forEach(track=>track.addEventListener('ended',()=>{if(run===generation)void stop('camera-ended')},{once:true}));
  }catch(error){if(run===generation)void stop('camera-error');throw error}
 };
 return {subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)},start,stop};
}
