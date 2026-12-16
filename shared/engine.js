// Pure game logic: same implementation runs in the browser, worker and Node.
export const HEURISTICS = [
  {id:'H1',name:'Score difference',description:'Evaluates only the difference in boxes already claimed.'},
  {id:'H2',name:'Immediate opportunities',description:'Adds the value of available box captures for the side to move.'},
  {id:'H3',name:'Safe edges & chains',description:'Considers immediate captures, safe moves and connected exposed chains.'},
  {id:'H4',name:'Balanced evaluation',description:'Combines score, capture potential, safe mobility and chain exposure with different weights.'}
];
const cache=new Map();
export function board(n=3){
  if(![2,3].includes(n)) throw Error('Board must be 2×2 or 3×3 boxes.');
  if(cache.has(n)) return cache.get(n);
  const edges=[], boxes=[], edgeBoxes=[], h=[], v=[];
  for(let r=0;r<=n;r++){h[r]=[]; for(let c=0;c<n;c++){h[r][c]=edges.length;edges.push({r,c,dir:'h'});}}
  for(let r=0;r<n;r++){v[r]=[]; for(let c=0;c<=n;c++){v[r][c]=edges.length;edges.push({r,c,dir:'v'});}}
  for(let i=0;i<edges.length;i++)edgeBoxes.push([]);
  for(let r=0;r<n;r++)for(let c=0;c<n;c++){
    const ids=[h[r][c],h[r+1][c],v[r][c],v[r][c+1]], index=boxes.length;
    boxes.push({r,c,ids,mask:ids.reduce((m,e)=>m|(1<<e),0)});
    ids.forEach(e=>edgeBoxes[e].push(index));
  }
  const b={n,edges,boxes,edgeBoxes,full:(1<<edges.length)-1};cache.set(n,b);return b;
}
export function initial(first=0){return {mask:0,a:0,b:0,turn:first,ownedA:0,ownedB:0};}
export const done=(g,s)=>s.mask===g.full;
export function legal(g,s){const arr=[];for(let e=0;e<g.edges.length;e++)if(!(s.mask&(1<<e)))arr.push(e);return arr;}
export function apply(g,s,e){
  if(!Number.isInteger(e)||e<0||e>=g.edges.length||(s.mask&(1<<e)))throw Error('Illegal edge');
  const mask=s.mask|(1<<e);let count=0,claimed=0;
  for(const i of g.edgeBoxes[e])if((mask&g.boxes[i].mask)===g.boxes[i].mask){count++;claimed|=1<<i;}
  return {mask,a:s.a+(s.turn===0?count:0),b:s.b+(s.turn===1?count:0),turn:count?s.turn:1-s.turn,ownedA:s.ownedA|(s.turn===0?claimed:0),ownedB:s.ownedB|(s.turn===1?claimed:0)};
}
function pop(x){x=x-((x>>>1)&0x55555555);x=(x&0x33333333)+((x>>>2)&0x33333333);return (((x+(x>>>4))&0x0F0F0F0)*0x01010101)>>>24;}
export function features(g,s){
  const counts=g.boxes.map(b=>pop(s.mask&b.mask));let captures=0,safe=0,chain=0,two=0;
  for(let i=0;i<counts.length;i++){if(counts[i]===3)captures++;if(counts[i]===2)two++;}
  for(let e=0;e<g.edges.length;e++)if(!(s.mask&(1<<e))){const adjacent=g.edgeBoxes[e];if(adjacent.every(i=>counts[i]<2))safe++;if(adjacent.length===2&&adjacent.every(i=>counts[i]>=2&&counts[i]<4))chain++;}
  return {captures,safe,chain,two};
}
export function evaluate(g,s,p,id){
  const d=p===0?s.a-s.b:s.b-s.a;
  if(done(g,s))return d===0?0:Math.sign(d)*10000+d*100;
  if(id==='H1')return d*100;
  const sign=s.turn===p?1:-1;
  if(id==='H2'){let c=0;for(const b of g.boxes)if(pop(s.mask&b.mask)===3)c++;return d*100+sign*40*c;}
  const {captures,safe,chain,two}=features(g,s);
  // When safe edges are exhausted, the side to move without a capture must open a box.
  const pressure=safe===0&&captures===0?-(two*5+chain*8):0;
  if(id==='H3')return d*100+sign*(35*captures+2*safe+pressure);
  if(id==='H4')return d*100+sign*(65*captures+safe+2*two*(captures>0?1:0)+2*pressure);
  throw Error('Unknown heuristic '+id);
}
export function rng(seed){let x=seed>>>0;return ()=>{x=(x+0x6D2B79F5)|0;let t=Math.imul(x^(x>>>15),1|x);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
function order(g,s,random){
  const m=legal(g,s).map(e=>{let captures=0,risk=0;for(const i of g.edgeBoxes[e]){const c=pop(g.boxes[i].mask&s.mask);if(c===3)captures++;else if(c===2)risk++;}return {e,rank:captures*10-risk,tie:random?random():e};});
  m.sort((a,b)=>b.rank-a.rank||a.tie-b.tie);return m.map(x=>x.e);
}
export function choose(g,s,id='H4',depth=3,random=Math.random){
  if(!HEURISTICS.some(h=>h.id===id))throw Error('Unknown heuristic');
  if(!Number.isInteger(depth)||depth<1||depth>5)throw Error('Depth must be 1–5');
  if(done(g,s))return {edge:null,nodes:0,value:0};
  const p=s.turn;let nodes=0;
  function search(t,left,alpha,beta){
    nodes++;
    if(left===0||done(g,t))return evaluate(g,t,p,id);
    const max=t.turn===p;let value=max?-Infinity:Infinity;
    for(const e of order(g,t)){
      const q=search(apply(g,t,e),left-1,alpha,beta);
      if(max){value=Math.max(value,q);alpha=Math.max(alpha,value);}else{value=Math.min(value,q);beta=Math.min(beta,value);}
      if(alpha>=beta)break;
    }return value;
  }
  let edge=null,value=-Infinity;
  for(const e of order(g,s,random)){const q=search(apply(g,s,e),depth-1,value,Infinity);if(q>value){value=q;edge=e;}}
  return {edge,nodes,value};
}
export function winner(s){return s.a===s.b?'draw':s.a>s.b?'A':'B';}
