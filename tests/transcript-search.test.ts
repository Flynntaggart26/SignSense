import {test,expect} from 'vitest'
import {matchCues} from '../src/transcriptSearch'
test('R2–R4 cue indices, accents and literal matching',()=>{
  const t=['CAFÉ café','x.y','cafe\u0301','<b>','xyz']
  expect(matchCues(t,' Café ')).toEqual([0,2])
  expect(matchCues(t,'.')).toEqual([1])
  expect(matchCues(t,'<b>')).toEqual([3])
  expect(matchCues(t,' ')).toEqual([])
})
