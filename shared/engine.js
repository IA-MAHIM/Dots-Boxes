// Pure game logic: same implementation runs in the browser, worker and Node.
export const HEURISTICS = [
  {id:'H1',name:'Score difference',description:'Evaluates only the difference in boxes already claimed.'},
  {id:'H2',name:'Immediate opportunities',description:'Adds the value of available box captures for the side to move.'},
  {id:'H3',name:'Safe edges & chains',description:'Considers immediate captures, safe moves and connected exposed chains.'},
  {id:'H4',name:'Balanced evaluation',description:'Combines score, capture potential, safe mobility and chain exposure with different weights.'}
];
const cache=new Map();
export function board(n=3){
  if(![2,3,4].includes(n)) throw Error('Board must be 2×2, 3×3 or 4×4 boxes.');
  if(cache.has(n)) return cache.get(n);
  const edges=[], boxes=[], edgeBoxes=[], h=[], v=[];
  for(let r=0;r<=n;r++){h[r]=[]; for(let c=0;c<n;c++){h[r][c]=edges.length;edges.push({r,c,dir:'h'});}}
  for(let r=0;r<n;r++){v[r]=[]; for(let c=0;c<=n;c++){v[r][c]=edges.length;edges.push({r,c,dir:'v'});}}
  for(let i=0;i<edges.length;i++)edgeBoxes.push([]);
  for(let r=0;r<n;r++)for(let c=0;c<n;c++){
    const ids=[h[r][c],h[r+1][c],v[r][c],v[r][c+1]], index=boxes.length;
    boxes.push({r,c,ids,mask:ids.reduce((m,e)=>m+2**e,0)});
    ids.forEach(e=>edgeBoxes[e].push(index));
  }
  const b={n,edges,boxes,edgeBoxes,full:2**edges.length-1,wide:edges.length>31};cache.set(n,b);return b;
}
export function initial(first=0){return {mask:0,a:0,b:0,turn:first,ownedA:0,ownedB:0};}
export const done=(g,s)=>s.mask===g.full;
// JavaScript bitwise operators truncate to 32 bits. Keep the full 40-edge
// mask as an exact Number and inspect its low and high words separately.
const WORD=2**32;
export function isUsed(s,e){return e<32?!!(s.mask&(1<<e)):!!(Math.floor(s.mask/WORD)&(1<<(e-32)));}
export function legal(g,s){const arr=[];for(let e=0;e<g.edges.length;e++)if(!isUsed(s,e))arr.push(e);return arr;}
function countBox(g,mask,box){return pop(mask&box.mask)+(g.wide?pop(Math.floor(mask/WORD)&Math.floor(box.mask/WORD)):0);}
export function apply(g,s,e){
  if(!Number.isInteger(e)||e<0||e>=g.edges.length||isUsed(s,e))throw Error('Illegal edge');
  const mask=s.mask+2**e;let count=0,claimed=0;
  for(const i of g.edgeBoxes[e])if(countBox(g,mask,g.boxes[i])===4){count++;claimed|=1<<i;}
  return {mask,a:s.a+(s.turn===0?count:0),b:s.b+(s.turn===1?count:0),turn:count?s.turn:1-s.turn,ownedA:s.ownedA|(s.turn===0?claimed:0),ownedB:s.ownedB|(s.turn===1?claimed:0)};
}
function pop(x){x=x-((x>>>1)&0x55555555);x=(x&0x33333333)+((x>>>2)&0x33333333);return (((x+(x>>>4))&0x0F0F0F0F)*0x01010101)>>>24;}
export function features(g,s){
  const counts=g.boxes.map(b=>countBox(g,s.mask,b));let captures=0,safe=0,chain=0,two=0;
  for(let i=0;i<counts.length;i++){if(counts[i]===3)captures++;if(counts[i]===2)two++;}
  for(let e=0;e<g.edges.length;e++)if(!isUsed(s,e)){const adjacent=g.edgeBoxes[e];if(adjacent.every(i=>counts[i]<2))safe++;if(adjacent.length===2&&adjacent.every(i=>counts[i]>=2&&counts[i]<4))chain++;}
  return {captures,safe,chain,two};
}
export function evaluate(g,s,p,id){
  const d=p===0?s.a-s.b:s.b-s.a;
  if(done(g,s))return d===0?0:Math.sign(d)*10000+d*100;
  if(id==='H1')return d*100;
  const sign=s.turn===p?1:-1;
  if(id==='H2'){let c=0;for(const b of g.boxes)if(countBox(g,s.mask,b)===3)c++;return d*100+sign*40*c;}
  const {captures,safe,chain,two}=features(g,s);
  // When safe edges are exhausted, the side to move without a capture must open a box.
  const pressure=safe===0&&captures===0?-(two*5+chain*8):0;
  if(id==='H3')return d*100+sign*(35*captures+2*safe+pressure);
  if(id==='H4')return d*100+sign*(65*captures+safe+2*two*(captures>0?1:0)+2*pressure);
  throw Error('Unknown heuristic '+id);
}
export function rng(seed){let x=seed>>>0;return ()=>{x=(x+0x6D2B79F5)|0;let t=Math.imul(x^(x>>>15),1|x);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
function order(g,s,random){
  const m=legal(g,s).map(e=>{let captures=0,risk=0;for(const i of g.edgeBoxes[e]){const c=countBox(g,s.mask,g.boxes[i]);if(c===3)captures++;else if(c===2)risk++;}return {e,rank:captures*10-risk,tie:random?random():e};});
  m.sort((a,b)=>b.rank-a.rank||a.tie-b.tie);return m.map(x=>x.e);
}
// Optional trace records real visited nodes, without changing search decisions.
// All root moves are retained; deeper levels keep at most four children per node.
export function choose(g,s,id='H4',depth=3,random=Math.random,options={}){
  if(!HEURISTICS.some(h=>h.id===id))throw Error('Unknown heuristic');
  if(!Number.isInteger(depth)||depth<1||depth>5)throw Error('Depth must be 1–5');
  if(done(g,s))return {edge:null,nodes:0,value:0};
  const p=s.turn;let nodes=0,cutoffs=0,pruned=0;
  function makeNode(t,e){return {edge:e,turn:t.turn,role:t.turn===p?'MAX':'MIN',a:t.a,b:t.b,children:[],visited:0,pruned:0,omitted:0};}
  const trace=options.trace?{player:p,heuristic:id,depth,root:makeNode(s,null)}:null;
  function search(t,left,alpha,beta,record){
    nodes++;
    const a0=alpha,b0=beta;
    if(left===0||done(g,t)){
      const value=evaluate(g,t,p,id);
      if(record)Object.assign(record,{value,bound:'exact',leaf:done(g,t)?'terminal':'depth limit'});
      return value;
    }
    const max=t.turn===p;let value=max?-Infinity:Infinity,visited=0;
    const candidates=order(g,t);
    for(const e of candidates){
      const next=apply(g,t,e),child=record&&record.children.length<4?makeNode(next,e):null;
      if(child)record.children.push(child);
      const q=search(next,left-1,alpha,beta,child);visited++;
      if(max){value=Math.max(value,q);alpha=Math.max(alpha,value);}else{value=Math.min(value,q);beta=Math.min(beta,value);}
      if(alpha>=beta){const skipped=candidates.length-visited;if(skipped){cutoffs++;pruned+=skipped;}break;}
    }
    if(record)Object.assign(record,{value,bound:value<=a0?'upper':value>=b0?'lower':'exact',visited,pruned:candidates.length-visited,omitted:visited-record.children.length});
    return value;
  }
  let edge=null,value=-Infinity;
  for(const e of order(g,s,random)){
    const next=apply(g,s,e),record=trace?makeNode(next,e):null;
    if(record)trace.root.children.push(record);
    const q=search(next,depth-1,value,Infinity,record);
    if(q>value){value=q;edge=e;}
  }
  if(trace){Object.assign(trace.root,{value,bound:'exact',visited:trace.root.children.length});Object.assign(trace,{recommended:edge,nodes,cutoffs,pruned});}
  return {edge,nodes,value,...(trace?{trace}:{})};
}
export function winner(s){return s.a===s.b?'draw':s.a>s.b?'A':'B';}
