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
  expect(v.parse('başlat')).toBe('resume')
  expect(v.parse('önceki')).toBe('back')
  expect(v.parse('hello world')).toBe('unknown')
})

test('voice-commands supported flag',()=>{
  const v=mountVoiceCommands()
  expect(typeof v.supported).toBe('boolean')
  expect(typeof v.active).toBe('function')
  expect(typeof v.start).toBe('function')
  expect(typeof v.stop).toBe('function')
})
