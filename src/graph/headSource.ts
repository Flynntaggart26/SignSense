export type HeadFrame={yaw:number|null;pitch?:number|null;gazeX?:number|null;gazeY?:number|null;at:number;status?:'camera-ended'|'camera-error'|'worker-error'|'stopped'};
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

export function createFaceSource():HeadSource {
 const listeners=new Set<(frame:HeadFrame)=>void>();let stream:MediaStream|undefined,worker:Worker|undefined,video:HTMLVideoElement|undefined,raf=0,generation=0,closed=false;
 const emit=(frame:HeadFrame)=>{if(!closed)for(const fn of listeners)fn(frame)};
 const stop=(status:HeadFrame['status']='stopped')=>{if(closed)return;generation++;notifyHeadClosed(emit,performance.now(),status,()=>{closed=true});cancelAnimationFrame(raf);video?.pause();if(video)video.srcObject=null;stream?.getTracks().forEach(track=>track.stop());stream=undefined;worker?.terminate();worker=undefined;video=undefined};
 const start=async()=>{
  if(stream)return;
  closed=false;const run=++generation;
  try {
   const acquired=await navigator.mediaDevices.getUserMedia({video:true,audio:false});
   if(run!==generation||closed){acquired.getTracks().forEach(track=>track.stop());return}
   stream=acquired;video=document.createElement('video');video.muted=true;video.playsInline=true;video.srcObject=stream;
   worker=new Worker(new URL('vision/face.worker.js',document.baseURI));
   const active=worker;
   await new Promise<void>((resolve,reject)=>{
    let initialized=false;
    const timeout=window.setTimeout(()=>reject(new Error('Face model initialization timed out')),15000);
    active.onmessage=e=>{
     if(run!==generation||closed)return;
     if(e.data.type==='ready'){initialized=true;clearTimeout(timeout);resolve();return}
     if(e.data.type==='error'){if(initialized){stop('worker-error');return}clearTimeout(timeout);reject(new Error(e.data.message||'Face model initialization failed'));return}
     if(e.data.type==='frame')emit(e.data as HeadFrame);
    };
    active.onerror=()=>{clearTimeout(timeout);reject(new Error('Face worker failed to load'))};
    active.postMessage({type:'init',base:new URL('vision/',document.baseURI).href});
   });
   if(run!==generation||closed)return;
   active.onerror=()=>{if(run===generation)stop('worker-error')};
   await video.play();
   const frame=()=>{if(run!==generation||closed||!video||!worker)return;if(video.readyState>=2){const bitmap= createImageBitmap(video);void bitmap.then(image=>{if(run!==generation||closed){image.close();return}worker?.postMessage({type:'frame',image,at:performance.now()},[image])}).catch(()=>{});}raf=requestAnimationFrame(frame)};
   frame();stream.getVideoTracks().forEach(track=>track.addEventListener('ended',()=>stop('camera-ended'),{once:true}));
  }catch(error){if(run===generation)stop('camera-error');throw error}
 };
 return {subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)},start,stop};
}
