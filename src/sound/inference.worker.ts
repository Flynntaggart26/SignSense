// Intentionally unavailable until a verified local model is provided by A3.
self.onmessage = (event: MessageEvent) => {
  const message = event.data as {session?:number;type?:string};
  self.postMessage({type:'unavailable',session:message?.session});
};
