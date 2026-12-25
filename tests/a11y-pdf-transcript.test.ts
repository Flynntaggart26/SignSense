// @vitest-environment jsdom
import {test,expect} from 'vitest'
import {mountPdfTranscript} from '../src/a11y/pdf-transcript'

test('pdf-transcript setPages and read methods',()=>{
  let spoken=''
  const speak=(text:string)=>{spoken=text}
  const pdf=mountPdfTranscript(speak)
  pdf.setPages([{page:1,text:['Merhaba dünya']}])
  expect(pdf.getPageCount()).toBe(1)
  expect(pdf.getCurrentPage()).toBe(0)
  pdf.readCurrent()
  expect(spoken).toContain('Sayfa 1')
  expect(spoken).toContain('Merhaba dünya')
})

test('pdf-transcript next and prev wrap',()=>{
  let spoken=''
  const speak=(text:string)=>{spoken=text}
  const pdf=mountPdfTranscript(speak)
  pdf.setPages([{page:1,text:['A']},{page:2,text:['B']},{page:3,text:['C']}])
  expect(pdf.getPageCount()).toBe(3)
  pdf.readCurrent()
  expect(spoken).toContain('Sayfa 1')
  pdf.next()
  expect(spoken).toContain('Sayfa 2')
  pdf.next()
  expect(spoken).toContain('Sayfa 3')
  pdf.next()
  expect(spoken).toContain('Sayfa 1')
  pdf.prev()
  expect(spoken).toContain('Sayfa 3')
})

test('pdf-transcript empty pages',()=>{
  let spoken=''
  const speak=(text:string)=>{spoken=text}
  const pdf=mountPdfTranscript(speak)
  pdf.setPages([])
  expect(pdf.getPageCount()).toBe(0)
  pdf.readCurrent()
  expect(spoken).toBe('')
})

test('pdf-transcript read all advances when each page finishes',()=>{
  const spoken:string[]=[]
  const ends:Array<()=>void>=[]
  const pdf=mountPdfTranscript((text,onEnd)=>{spoken.push(text);ends.push(onEnd??(()=>{}))})
  pdf.setPages([{page:1,text:['A']},{page:2,text:['B']}])
  pdf.readAll()
  expect(spoken).toHaveLength(1)
  expect(spoken[0]).toContain('Sayfa 1')
  ends[0]()
  expect(spoken).toHaveLength(2)
  expect(spoken[1]).toContain('Sayfa 2')
  ends[1]()
  expect(spoken).toHaveLength(2)
})
