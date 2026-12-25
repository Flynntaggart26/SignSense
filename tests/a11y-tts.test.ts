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
