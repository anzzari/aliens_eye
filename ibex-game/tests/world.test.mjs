// Лес и автовыбор графики: расстановка елей рощами и выбор уровня качества по устройству.
import test from 'node:test';import assert from 'node:assert/strict';
import {world} from './helpers.mjs';import {layout} from '../js/world/layout.js';import {pickQuality,QUALITY,WORLD} from '../js/config.js';

test('автовыбор графики: телефоны легче, сильные компьютеры выше',()=>{
  const T=[[{touch:true,mem:2,cores:8},'low'],[{touch:true,mem:8,cores:8},'medium'],[{cores:4},'medium'],[{cores:8},'high'],
    [{cores:16,gpu:'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)'},'ultra'],[{cores:6,gpu:'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)'},'high'],
    [{cores:12,gpu:'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)'},'medium'],[{cores:12,gpu:'ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11)'},'ultra'],
    [{cores:10,gpu:'ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Pro, Unspecified Version)'},'ultra'],[{cores:8,gpu:'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)'},'high'],
    [{cores:8,gpu:'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))'},'low'],[{cores:4,gpu:'ANGLE (AMD, AMD Radeon RX 580 Series Direct3D11)'},'high'],[{},'medium'],
    [{cores:4,gpu:'ANGLE (AMD, AMD Radeon(TM) Vega 3 Graphics Direct3D11)'},'medium'],[{cores:4,gpu:'ANGLE (NVIDIA, NVIDIA GeForce GT 710 Direct3D11)'},'medium'],[{cores:12,gpu:'ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Laptop GPU Direct3D11)'},'high'],
    [{cores:8,gpu:'ANGLE (NVIDIA, NVIDIA GeForce GTX 1650 Direct3D11)'},'high'],[{cores:16,gpu:'ANGLE (AMD, AMD Radeon RX 7900 XTX Direct3D11)'},'ultra'],[{cores:6,gpu:'ANGLE (NVIDIA, NVIDIA GeForce GTX 1060 6GB Direct3D11)'},'high']];
  for(const[a,w]of T)assert.equal(pickQuality(a),w,JSON.stringify(a));
  for(const k of Object.values(T).map(t=>t[1]))assert.ok(QUALITY[k],k)});

test('уровни качества: у каждого есть все числа, телефонные легче',()=>{
  const K=Object.keys(QUALITY.ultra);for(const[n,q]of Object.entries(QUALITY))for(const k of K)assert.equal(typeof q[k],'number',n+'.'+k);
  for(const k of['ntrees','ftrees','treeR','grass','shadow','ao'])assert.ok(QUALITY.low[k]<=QUALITY.medium[k]&&QUALITY.medium[k]<=QUALITY.high[k]&&QUALITY.high[k]<=QUALITY.ultra[k],k);
  assert.equal(QUALITY.low.ao,0);assert.equal(QUALITY.medium.ao,0)});

test('ели стоят рощами, одинаково при каждом запуске, и не выше границы леса',()=>{
  const A=layout(world()).trees,B=layout(world()).trees;assert.equal(A.length,B.length);
  for(let i=0;i<A.length;i+=97){assert.equal(A[i].x,B[i].x);assert.equal(A[i].z,B[i].z);assert.equal(A[i].s,B[i].s)}
  assert.ok(A.length>24000&&A.length<=36000,'елей '+A.length);
  const g=new Map();for(const t of A){const k=Math.floor(t.x/10)+','+Math.floor(t.z/10);(g.get(k)||g.set(k,[]).get(k)).push(t)}
  let nb=0,c=0,close=0;for(let i=0;i<A.length;i+=23){const t=A[i],ci=Math.floor(t.x/10),cj=Math.floor(t.z/10);let k=0;
    for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const o of g.get((ci+a)+','+(cj+b))||[])if(o!==t){const d=Math.hypot(o.x-t.x,o.z-t.z);if(d<10)k++;if(d<.9)close++}
    nb+=k;c++}
  assert.ok(nb/c>3,'в роще у ели должно быть несколько соседей в 10 м, а вышло '+(nb/c).toFixed(1));assert.equal(close,0,'ели не растут вплотную');
  for(const t of A){assert.ok(t.y<WORLD.treeLine+60,'ель выше границы леса: '+t.y);assert.ok(t.s>1.2&&t.s<17,"рост ели "+t.s);assert.ok(t.q>=0&&t.q<1);assert.ok(t.f>=0&&t.f<=1)}
  const S=new Set();for(const t of A)S.add(Math.floor(t.x/20)+','+Math.floor(t.z/20));assert.ok(S.size*400/1e6<5,'лес не должен занимать всю карту: '+(S.size*400/1e6).toFixed(2)+' км²')});
