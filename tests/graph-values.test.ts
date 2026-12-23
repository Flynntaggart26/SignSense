import {test,expect} from 'vitest'
import {valueRows} from '../src/graph/valueTable'
import type {Plot} from '../src/graph/types'
test('R1–R3 endpoints and disconnected samples',()=>{
  const plot:Plot={bounds:{xMin:-4,xMax:4,yMin:-5,yMax:5},points:[],notes:[],
    segments:{f:[[{x:-4,y:0},{x:-1,y:3}],[{x:1,y:2},{x:4,y:5}]],g:[]}}
  const rows=valueRows(plot,true)
  expect(rows.map(r=>r.x)).toEqual([-4,-3,-2,-1,0,1,2,3,4])
  expect(rows[0]).toEqual({x:-4,f:0,g:null})
  expect(rows[4]).toEqual({x:0,f:null,g:null})
  expect(rows[8]).toEqual({x:4,f:5,g:null})
  expect(valueRows(plot,false)[0]).not.toHaveProperty('g')
})
