// @vitest-environment jsdom
import {test,expect} from 'vitest'
import {mountEquationA11y} from '../src/a11y/equation-a11y'

test('equation-a11y register and speak',()=>{
  let spoken=''
  const tts={speak:(text:string)=>{spoken=text},stop:()=>{}}
  const eq=mountEquationA11y(tts)
  const el=document.createElement('button')
  el.textContent='x^2 - 4'
  document.body.append(el)
  eq.register('eq-1','x^2 - 4','f x kareksi 4',el)
  expect(el.getAttribute('role')).toBe('button')
  expect(el.tabIndex).toBe(0)
  eq.speak('eq-1')
  expect(spoken).toBe('f x kareksi 4')
  document.body.removeChild(el)
})

test('equation-a11y does not override existing text content',()=>{
  let spoken=''
  const tts={speak:(text:string)=>{spoken=text},stop:()=>{}}
  const eq=mountEquationA11y(tts)
  const el=document.createElement('button')
  el.textContent='f(x) = x^2 - 4'
  document.body.append(el)
  eq.register('eq-2','x^2 - 4','f x kareksi 4',el)
  expect(el.getAttribute('aria-label')).toBeNull()
  document.body.removeChild(el)
})

test('equation-a11y clear removes attributes',()=>{
  let spoken=''
  const tts={speak:(text:string)=>{spoken=text},stop:()=>{}}
  const eq=mountEquationA11y(tts)
  const el=document.createElement('button')
  el.textContent=''
  document.body.append(el)
  eq.register('eq-3','x','x',el)
  expect(el.getAttribute('role')).toBe('button')
  eq.clear()
  expect(el.getAttribute('role')).toBeNull()
  expect(el.tabIndex).toBe(-1)
  // clear() replaces element with clone; original is detached
  expect(document.body.contains(el)).toBe(false)
})
