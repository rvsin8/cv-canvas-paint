import test from 'node:test';
import assert from 'node:assert/strict';
import { traceProgress, TRACES, RADIUS } from './practice.mjs';
const xy=([x,y])=>({x,y});
test('both reference traces visit all numbered rings',()=>{
 for(const t of Object.values(TRACES)) assert.equal(traceProgress(t.points.map(xy),t.points),t.points.length);
});
test('a tap and a reverse sweep cannot earn completion',()=>{
 const p=TRACES.pier.points;
 assert.equal(traceProgress([xy(p[0])],p),1);
 assert.equal(traceProgress([...p].reverse().map(xy),p),1);
});
test('pointer coalescing and stepwise keys produce identical crossing',()=>{
 const p=TRACES.pier.points, coarse=p.map(xy), fine=[];
 for(let i=0;i<p.length-1;i++){
  const a=coarse[i],b=coarse[i+1];
  for(let j=0;j<10;j++)fine.push({x:a.x+(b.x-a.x)*j/10,y:a.y+(b.y-a.y)*j/10});
 }
 fine.push(coarse.at(-1)); assert.equal(traceProgress(fine,p),traceProgress(coarse,p));
});
test('out-of-order hits on one segment do not count before earlier gates',()=>{
 const p=[[100,100],[50,100]];
 assert.equal(traceProgress([{x:0,y:100},{x:175,y:100}],p),1);
 assert.equal(traceProgress([{x:175,y:100},{x:0,y:100}],p),2);
 assert.equal(traceProgress([{x:0,y:100+RADIUS},{x:175,y:100+RADIUS}],p),1);
});
