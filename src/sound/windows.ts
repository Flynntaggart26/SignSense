const WINDOW=15600, HOP=7680;

/** Assemble fixed 975 ms windows, preserving overlap across arbitrary input blocks. */
export function windows(push:(pcm:Float32Array,firstSample:number)=>void) {
  let parts:Float32Array[]=[];
  let buffered=0;
  let start=0;
  let expected:number|undefined;
  let sinceWindow=0;
  return (block:Float32Array, firstSample?:number) => {
    if(!(block instanceof Float32Array)||block.length===0) return;
    const first=firstSample??expected??0;
    if(expected!==undefined&&first!==expected) { parts=[];buffered=0;start=first;sinceWindow=0; }
    if(expected===undefined) start=first;
    expected=first+block.length;
    parts.push(block.slice());buffered+=block.length;
    while(buffered>=WINDOW) {
      const pcm=new Float32Array(WINDOW);let copied=0;
      for(const part of parts) { const n=Math.min(part.length,WINDOW-copied);pcm.set(part.subarray(0,n),copied);copied+=n;if(copied===WINDOW)break; }
      push(pcm,start);
      const discard=HOP;let left=discard;
      while(left&&parts.length) { if(parts[0].length<=left){left-=parts[0].length;parts.shift();}else{parts[0]=parts[0].subarray(left);left=0;} }
      buffered-=discard;start+=discard;sinceWindow=0;
    }
  };
}
