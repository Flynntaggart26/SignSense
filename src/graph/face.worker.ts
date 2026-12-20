/// <reference lib="webworker" />
import {FaceLandmarker,FilesetResolver} from '@mediapipe/tasks-vision';
declare const self:DedicatedWorkerGlobalScope;
type Request={image:ImageBitmap;at:number};
let task:FaceLandmarker|undefined,ready:Promise<FaceLandmarker>|undefined,busy=false;
async function model():Promise<FaceLandmarker>{
 if(!ready)ready=(async()=>{const files=await FilesetResolver.forVisionTasks('/vision');return FaceLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'/vision/face_landmarker.task'},runningMode:'VIDEO',numFaces:2,outputFacialTransformationMatrixes:true})})();
 return ready;
}
self.onmessage=async(event:MessageEvent<Request>)=>{
 const {image,at}=event.data;if(busy){image.close();return}busy=true;
 try{task=await model();const result=task.detectForVideo(image,at);const matrices=result.facialTransformationMatrixes??[];let yaw:number|null=null;if(matrices.length===1){const values=matrices[0].data;const x=values[8],z=values[10];if(Number.isFinite(x)&&Number.isFinite(z)&&Math.hypot(x,z)>1e-6)yaw=Math.atan2(x,z)*180/Math.PI;}self.postMessage({yaw,at})}
 catch{self.postMessage({yaw:null,at})}finally{image.close();busy=false}
};
self.addEventListener('message',event=>{if(event.data==='close'){task?.close();task=undefined;self.close()}});
