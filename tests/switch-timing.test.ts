// @vitest-environment jsdom
import {test,expect,vi,afterEach} from 'vitest'
import {cycle} from '../src/switch'
afterEach(()=>{vi.useRealTimers()})
test('R1–R4 first scan, hold, release and lost focus',()=>{
  vi.useFakeTimers()
  const run=vi.fn(), seen:string[]=[]
  const list=['a','b'].map(id=>({id,label:id,element:document.createElement('button'),run}))
  const start=(extra=0)=>cycle(list,2000,a=>seen.push(a.id),extra)
  const base=start()
  vi.advanceTimersByTime(2000)
  expect(seen).toEqual(['a','b'])
  base.stop()
  seen.length=0
  const scan=start(1000)
  vi.advanceTimersByTime(2999)
  expect(seen).toEqual(['a'])
  vi.advanceTimersByTime(2001)
  expect(seen).toEqual(['a','b','a'])
  scan.press()
  scan.press()
  vi.advanceTimersByTime(8000)
  expect(run).toHaveBeenCalledTimes(1)
  scan.release(list)
  vi.advanceTimersByTime(2999)
  expect(seen.at(-1)).toBe('a')
  vi.advanceTimersByTime(1)
  expect(seen.at(-1)).toBe('b')
  scan.press()
  scan.pause()
  const count=seen.length
  scan.release(list)
  vi.advanceTimersByTime(9000)
  expect(seen).toHaveLength(count)
  scan.stop()
})

test('a choice that opens a new menu restarts scanning at its first option',()=>{
  vi.useFakeTimers()
  const run=vi.fn(), seen:string[]=[]
  const list=(...ids:string[])=>ids.map(id=>({id,label:id,element:document.createElement('button'),run}))
  const scan=cycle(list('a','b','c','d'),2000,a=>seen.push(a.id))
  vi.advanceTimersByTime(6000)
  expect(seen.at(-1)).toBe('d')
  scan.press()
  scan.release(list('x','y'))
  expect(seen.at(-1)).toBe('x')
  scan.stop()
})
