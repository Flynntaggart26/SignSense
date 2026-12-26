// @vitest-environment jsdom
import {test,expect} from 'vitest'
import {mountTts} from '../src/a11y/tts'

test('tts module creates and exposes state methods',()=>{
  const tts=mountTts()
  expect(typeof tts.speak).toBe('function')
  expect(typeof tts.stop).toBe('function')
  expect(typeof tts.pause).toBe('function')
  expect(typeof tts.resume).toBe('function')
  expect(typeof tts.state).toBe('function')
  expect(typeof tts.supported).toBe('function')
  expect(tts.state()).toBe('idle')
})

test('tts stop resets state to idle',()=>{
  const tts=mountTts()
  tts.stop()
  expect(tts.state()).toBe('idle')
})

test('system voice fallback prefers local voices and honors select, pause, resume and stop',()=>{
  const spoken:string[]=[]
  let current:any=null
  let paused=false
  let cancelled=0
  const synth=Object.assign(new EventTarget(),{
    getVoices:()=>[
      {name:'Remote',lang:'tr-TR',localService:false},
      {name:'Zira',lang:'en-US',localService:true},
    ],
    speak:(utterance:any)=>{
      current=utterance
      spoken.push(utterance.text)
      utterance.onstart?.()
    },
    cancel:()=>{cancelled++;current=null},
    pause:()=>{paused=true},
    resume:()=>{paused=false},
  })
  const originalSynth=Object.getOwnPropertyDescriptor(window,'speechSynthesis')
  const originalUtterance=Object.getOwnPropertyDescriptor(window,'SpeechSynthesisUtterance')
  Object.defineProperty(window,'speechSynthesis',{value:synth,configurable:true})
  Object.defineProperty(window,'SpeechSynthesisUtterance',{
    value:class{
      lang=''
      voice:any=null
      rate=1
      pitch=1
      volume=1
      onstart:any
      onend:any
      onerror:any
      constructor(public text:string){}
    },
    configurable:true,
  })
  try{
    const tts=mountTts()
    expect(tts.supported()).toBe(true)
    expect(tts.getVoices().find(voice=>voice.name==='system:Zira')).toMatchObject({kind:'system',local:true})
    tts.selectVoice('system:Zira')
    const ended:number[]=[]
    tts.speak('Merhaba',()=>ended.push(1))
    expect(tts.state()).toBe('speaking')
    expect(spoken).toEqual(['Merhaba'])
    expect(current.voice.name).toBe('Zira')
    tts.pause()
    expect(tts.state()).toBe('paused')
    expect(paused).toBe(true)
    tts.resume()
    expect(tts.state()).toBe('speaking')
    expect(paused).toBe(false)
    current.onend()
    expect(tts.state()).toBe('idle')
    expect(ended).toEqual([1])
    tts.speak('Tekrar')
    tts.stop()
    expect(tts.state()).toBe('idle')
    expect(cancelled).toBeGreaterThan(0)
  }finally{
    if(originalSynth)Object.defineProperty(window,'speechSynthesis',originalSynth)
    else Reflect.deleteProperty(window,'speechSynthesis')
    if(originalUtterance)Object.defineProperty(window,'SpeechSynthesisUtterance',originalUtterance)
    else Reflect.deleteProperty(window,'SpeechSynthesisUtterance')
  }
})

test('speakScoped uses the requested voice without changing the shared selection and isolates cancellation',()=>{
  const spoken:Array<{text:string;voice:string}>=[]
  let current:any=null
  let cancelled=0
  const synth=Object.assign(new EventTarget(),{
    getVoices:()=>[
      {name:'Zira',lang:'en-US',localService:true,voiceURI:'Zira'},
      {name:'David',lang:'en-US',localService:true,voiceURI:'David'},
    ],
    speak:(utterance:any)=>{current=utterance;spoken.push({text:utterance.text,voice:utterance.voice?.name})},
    cancel:()=>{cancelled++;current=null},
    pause:()=>{},resume:()=>{},
  })
  const originalSynth=Object.getOwnPropertyDescriptor(window,'speechSynthesis')
  const originalUtterance=Object.getOwnPropertyDescriptor(window,'SpeechSynthesisUtterance')
  Object.defineProperty(window,'speechSynthesis',{value:synth,configurable:true})
  Object.defineProperty(window,'SpeechSynthesisUtterance',{
    value:class{lang='';voice:any=null;rate=1;pitch=1;volume=1;onstart:any;onend:any;onerror:any;constructor(public text:string){}},
    configurable:true,
  })
  try{
    const events:any[]=[]
    const tts=mountTts()
    tts.subscribe(event=>events.push(event))
    tts.selectVoice('system:Zira')
    expect(tts.getVoices().map(v=>v.name)).toEqual(['system:Zira','system:David'])
    const graphHandle=tts.speakScoped('system:David','Graph overview',{rate:1.5})
    expect(tts.selectedVoice()).toBe('system:Zira')
    expect(tts.active()).toEqual({id:graphHandle.id,voiceKey:'system:David'})
    expect(spoken).toEqual([{text:'Graph overview',voice:'David'}])
    expect(graphHandle.voiceKey).toBe('system:David')
    // Starting narration through the shared default voice takes over ownership.
    const shared=tts.speak('Shared reading',()=>{})
    expect(tts.active()).toEqual({id:shared.id,voiceKey:'system:Zira'})
    expect(spoken.at(-1)).toEqual({text:'Shared reading',voice:'Zira'})
    expect(events.some(e=>e.type==='cancel'&&e.owner===graphHandle.id)).toBe(true)
    // The graph's stale cancel handle must not interrupt the newer shared speech.
    graphHandle.cancel()
    expect(tts.state()).toBe('speaking')
    expect(current?.text).toBe('Shared reading')
    // Cancelling the current owner does stop it.
    shared.cancel()
    expect(tts.state()).toBe('idle')
    expect(tts.active()).toBeUndefined()
    expect(events.some(e=>e.type==='cancel'&&e.owner===shared.id)).toBe(true)
    expect(cancelled).toBeGreaterThan(0)
  }finally{
    if(originalSynth)Object.defineProperty(window,'speechSynthesis',originalSynth)
    else Reflect.deleteProperty(window,'speechSynthesis')
    if(originalUtterance)Object.defineProperty(window,'SpeechSynthesisUtterance',originalUtterance)
    else Reflect.deleteProperty(window,'SpeechSynthesisUtterance')
  }
})
