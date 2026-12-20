export type HeadFrame={yaw:number|null;at:number;status?:'camera-ended'|'camera-error'|'worker-error'|'stopped'};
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
   worker=new Worker(new URL('./face.worker.ts',import.meta.url));
   worker.onmessage=e=>{if(run===generation&&!closed)emit(e.data as HeadFrame)};worker.onerror=()=>{if(run===generation)stop('worker-error')};
   await video.play();
   const frame=()=>{if(run!==generation||closed||!video||!worker)return;if(video.readyState>=2){const bitmap= createImageBitmap(video);void bitmap.then(image=>{if(run!==generation||closed){image.close();return}worker?.postMessage({image,at:performance.now()},[image])}).catch(()=>{});}raf=requestAnimationFrame(frame)};
   frame();stream.getVideoTracks().forEach(track=>track.addEventListener('ended',()=>stop('camera-ended'),{once:true}));
  }catch(error){stop('camera-error');throw error}
 };
 return {subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)},start,stop};
}
