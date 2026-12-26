// @vitest-environment jsdom
import {test,expect} from 'vitest'
import {mountVoiceCommands,type VoiceCommand} from '../src/a11y/voice-commands'

test('voice-commands parse Turkish commands',()=>{
  const v=mountVoiceCommands()
  expect(v.parse('ileri')).toBe('next')
  expect(v.parse('geri')).toBe('back')
  expect(v.parse('duraklat')).toBe('pause')
  expect(v.parse('devam et')).toBe('resume')
  expect(v.parse('transkript')).toBe('transcript')
  expect(v.parse('kapat')).toBe('close')
  expect(v.parse('baslat')).toBe('resume')
  expect(v.parse('başlat')).toBe('resume')
  expect(v.parse('önceki')).toBe('back')
  expect(v.parse('hello world')).toBe('unknown')
})

test('voice-commands match whole words and fold Turkish casing',()=>{
  const v=mountVoiceCommands()
  expect(v.parse('İLERİ')).toBe('next')
  expect(v.parse('Başlat!')).toBe('resume')
  expect(v.parse('durak')).toBe('unknown')
  expect(v.parse('gerilim')).toBe('unknown')
  expect(v.parse('kapatma')).toBe('unknown')
  expect(v.parse('next step')).toBe('next')
  expect(v.parse('')).toBe('unknown')
})

test('voice-commands supported flag',()=>{
  const v=mountVoiceCommands()
  expect(typeof v.supported).toBe('boolean')
  expect(typeof v.active).toBe('function')
  expect(typeof v.start).toBe('function')
  expect(typeof v.stop).toBe('function')
})

test('voice-commands refuse recognition without on-device processing',()=>{
  const original=Object.getOwnPropertyDescriptor(window,'SpeechRecognition')
  try{
    class NetworkRecognition{
      lang=''
      onresult:any
      onerror:any
      onend:any
      started=false
      start(){this.started=true}
      stop(){}
    }
    Object.defineProperty(window,'SpeechRecognition',{value:NetworkRecognition,configurable:true})
    const v=mountVoiceCommands()
    expect(v.supported).toBe(false)
    v.start()
    expect(v.active()).toBe(false)
  }finally{
    if(original)Object.defineProperty(window,'SpeechRecognition',original)
    else Reflect.deleteProperty(window,'SpeechRecognition')
  }
})

test('voice-commands refuse recognition that reports processLocally false',()=>{
  const original=Object.getOwnPropertyDescriptor(window,'SpeechRecognition')
  try{
    class RefusingRecognition{
      get processLocally(){return false}
      set processLocally(_value:boolean){}
      lang=''
      onresult:any
      onerror:any
      onend:any
      start(){}
      stop(){}
    }
    Object.defineProperty(window,'SpeechRecognition',{value:RefusingRecognition,configurable:true})
    const v=mountVoiceCommands()
    expect(v.supported).toBe(false)
  }finally{
    if(original)Object.defineProperty(window,'SpeechRecognition',original)
    else Reflect.deleteProperty(window,'SpeechRecognition')
  }
})

test('voice-commands start local recognition and dispatch parsed commands',()=>{
  const original=Object.getOwnPropertyDescriptor(window,'SpeechRecognition')
  try{
    class LocalRecognition{
      static last:LocalRecognition|undefined
      processLocally=true
      lang=''
      onresult:any
      onerror:any
      onend:any
      started=false
      stopped=false
      constructor(){LocalRecognition.last=this}
      start(){this.started=true}
      stop(){this.stopped=true}
    }
    Object.defineProperty(window,'SpeechRecognition',{value:LocalRecognition,configurable:true})
    const calls:string[]=[]
    const v=mountVoiceCommands({onNext:()=>calls.push('next'),onBack:()=>calls.push('back')})
    expect(v.supported).toBe(true)
    v.start()
    expect(v.active()).toBe(true)
    const recognition=LocalRecognition.last
    expect(recognition?.started).toBe(true)
    recognition?.onresult?.({results:[[{transcript:'ileri'}]]})
    recognition?.onresult?.({results:[[{transcript:'geri'}]]})
    expect(calls).toEqual(['next','back'])
    v.stop()
    expect(v.active()).toBe(false)
  }finally{
    if(original)Object.defineProperty(window,'SpeechRecognition',original)
    else Reflect.deleteProperty(window,'SpeechRecognition')
  }
})
