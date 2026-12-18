import {test} from 'node:test'
import assert from 'node:assert/strict'
import {nextSort,sortRows,tableView} from '../src/client/dashboard.js'

test('all-zero rows and columns disappear after filtering, never based on just the first page',()=>{
  const zero={tokens:0,requests:0,input:0,output:0,cacheRead:0,cacheWrite:0,cost:0,unpriced:0,ms:0,generated:0}
  const normal={...zero,tokens:1,input:1,requests:1,cost:0.000001}
  const write={...normal,cacheWrite:2,tokens:3}
  const preferred={key:'cacheWrite',ascending:true}
  const all=tableView([zero,...Array(61).fill(normal),write],preferred)
  assert.equal(all.rows.length,62);assert.ok(all.cols.includes('cacheWrite'));assert.equal(all.sort,preferred)
  const current=tableView([normal,zero],preferred)
  assert.deepEqual(current.rows,[normal]);assert.deepEqual(current.cols,['cost','tokens','requests','input','speed'])
  assert.deepEqual(current.sort,{key:'tokens',ascending:false})
  assert.deepEqual(nextSort(current.sort,'tokens'),{key:'tokens',ascending:true})
  assert.equal(tableView([normal,write],preferred).sort,preferred)
  assert.deepEqual(tableView([zero]).cols,[])
  const missing=tableView([{...zero,requests:1,unpriced:1}])
  assert.deepEqual(missing.cols,['cost','requests','hit','speed']);assert.equal(missing.sort.key,'requests')
})

test('header click selects its column, repeats reverse it and names use natural order',()=>{
  const initial={key:'tokens',ascending:false}
  const names=nextSort(initial,'label')
  assert.equal(names.ascending,true)
  const rows=[{label:'m10',tokens:80},{label:'m2',tokens:3}]
  assert.equal(sortRows(rows,names)[0].label,'m2')
  assert.equal(sortRows(rows,nextSort(names,'label'))[0].label,'m10')
  assert.equal(sortRows(rows,names,r=>r.label==='m2'?'Z':'A')[0].label,'m10')
  assert.deepEqual(nextSort(names,'tokens'),initial)
  assert.equal(sortRows(rows)[0].tokens,80)
  assert.equal(sortRows(rows,nextSort(initial,'tokens'))[0].tokens,3)
  assert.equal(rows[0].tokens,80)
})
test('sort every raw numeric column before pagination, not the compact or rounded text',()=>{
  for(const key of ['tokens','requests','cost','input','output','cacheRead','cacheWrite']) {
    const rows=Array.from({length:75},(_,i)=>({[key]:1000+i/1000}))
    const sort=nextSort({key:'label',ascending:true},key)
    assert.equal(sortRows(rows,sort)[0][key],1000.074)
    assert.equal(sortRows(rows,nextSort(sort,key))[0][key],1000)
  }
})
test('hit, speed and price use displayed definitions and keep unavailable rows last',()=>{
  const a={input:0,cacheRead:50,cacheWrite:50,ms:1000,generated:90,cost:0,requests:3,unpriced:0}
  const b={input:20,cacheRead:40,cacheWrite:0,ms:100,generated:10,cost:2,requests:3,unpriced:1}
  const missing={input:0,cacheRead:0,cacheWrite:0,ms:0,generated:0,cost:0,requests:1,unpriced:1}
  for(const key of ['hit','speed','cost']){
    assert.deepEqual(sortRows([missing,b,a],{key,ascending:true}),[a,b,missing])
    assert.deepEqual(sortRows([missing,a,b],{key,ascending:false}),[b,a,missing])
  }
})
