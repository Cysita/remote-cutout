const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../src/geometry.js');
const Edges = require('../src/edges.js');
const Pattern = require('../src/pattern.js');

const hole = { x:12, y:12, w:10, h:10, oval:true, label:'Power' };
const model = { w:56, h:180, paper:'A4', holes:[hole] };
const unit = [[0,0],[1,0],[1,1],[0,1]];

test('projective calibration maps corners and an independent interior point', () => {
  const quad = [[.25,0],[.75,0],[1,1],[0,1]];
  const [a,b,c,d,e,f,p,q] = G.homography(quad);
  function check([u,v],[x,y]) {
    const z = 1 + p*u + q*v;
    assert.ok(Math.abs((a*u+b*v+c)/z-x) < 1e-9);
    assert.ok(Math.abs((d*u+e*v+f)/z-y) < 1e-9);
  }
  unit.forEach((pt,i) => check(pt,quad[i]));
  check([.5,.5],[.5,1/3]); // intersection of the two diagonals
  assert.throws(() => G.homography([[0,0],[1,1],[1,0],[0,1]]),RangeError);
  assert.equal(G.frameOK([[0,0],[0,0],[1,1],[0,1]]),false);
});

test('full-frame calibration preserves edge pixels', () => {
  const data = Uint8ClampedArray.from({length:60}, (_,i) => i*4);
  const src = { width:3,height:5,data };
  const out = { ...src,data:new Uint8ClampedArray(data.length) };
  G.rectify(src,out,unit);
  assert.deepEqual(out.data,data);
});

test('a clean outline gets a suggestion, a blank background does not', () => {
  const data = new Uint8ClampedArray(100*100*4).fill(250);
  const src = { width:100,height:100,data };
  assert.equal(Edges.estimate(src),null);
  for (let y=10;y<90;y++) data.fill(40,(y*100+35)*4,(y*100+65)*4);
  assert.deepEqual(Edges.estimate(src),[[.35,.1],[.65,.1],[.65,.9],[.35,.9]]);
});

test('keep a 2 mm margin and preserve physical proportions when recalibrating', () => {
  const edge = G.constrain({ ...hole, w:11.9, x:0, y:200 },56,180);
  assert.deepEqual([edge.x,edge.y],[7.95,173]);
  assert.equal(G.issue({ ...model,holes:[edge] }),null);
  const resized = G.resize(model,84,90).holes[0];
  assert.deepEqual([resized.x,resized.y,resized.w,resized.h],[18,6,15,5]);
});

test('one millimeter between bounding boxes is enough, including ovals', () => {
  const pair = x => G.issue({ ...model,holes:[hole,{ ...hole,x }] });
  assert.equal(pair(23),null);
  assert.deepEqual(pair(22.95),{reason:'close',i:0,j:1});
  assert.equal(G.issue({...model,holes:[]}).reason,'empty');
});

test('single-sheet limits never silently scale the cover', () => {
  for (const [paper,h] of [['A4',267],['Letter',249.4]]) {
    assert.equal(G.issue({ ...model,paper,h }),null);
    assert.deepEqual(G.issue({ ...model,paper,h:h+.1 }),{reason:'paper',limit:h,excess:.1});
  }
});

test('caption placement avoids openings and reports an unprintable label', () => {
  const placement = G.captions(model,()=>14);
  assert.equal(placement.placed.length,1);
  assert.ok(!G.near(hole,placement.placed[0],1));
  assert.deepEqual(G.captions(model,()=>57).missed,[0]);
});

test('paper artwork has a true-size outline and two orthogonal rulers', () => {
  const { width,height,ops } = Pattern.page(model,[],false);
  assert.deepEqual([width,height],[210,297]);
  const outer = ops.find(op=>op.d).d;
  const coords = [1,2].map(i=>outer.filter(op=>op.length>1).map(op=>op.at(i-3)));
  assert.deepEqual(coords.map(axis=>Math.max(...axis)-Math.min(...axis)),[56,180]);
  const rulers = ops.filter(op=>op.thickness===.35).map(({d:[a,b]})=>[b[1]-a[1],b[2]-a[2]]);
  assert.deepEqual(rulers,[[50,0],[0,50]]);
});
