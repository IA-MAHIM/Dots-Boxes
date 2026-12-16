import {board,initial,done,choose,apply,winner,rng,HEURISTICS} from './engine.js';
export function plan({size=3,depth=3,games=100,seed=4383}={}){
  board(size);if(!Number.isInteger(depth)||depth<1||depth>4)throw Error('Experiment depth must be 1–4');
  if(!Number.isInteger(games)||games<2||games>100||games%2)throw Error('Use an even game count from 2 to 100');
  if(!Number.isSafeInteger(seed)||seed<0||seed>4294967295)throw Error('Invalid seed');
  const jobs=[];let pair=0;
  for(let i=0;i<HEURISTICS.length;i++)for(let j=i+1;j<HEURISTICS.length;j++,pair++)for(let k=0;k<games;k++){
    jobs.push({size,depth,seed:(seed+pair*100003+Math.floor(k/2)*997)>>>0,match:k+1,pair:HEURISTICS[i].id+' vs '+HEURISTICS[j].id,ha:k%2?HEURISTICS[j].id:HEURISTICS[i].id,hb:k%2?HEURISTICS[i].id:HEURISTICS[j].id});
  }return jobs;
}
export function play(job){
  const g=board(job.size);let s=initial(0),moves=0,nodesA=0,nodesB=0,msA=0,msB=0,turnA=0,turnB=0;
  const ra=rng(job.seed+1),rb=rng(job.seed+2);
  while(!done(g,s)){const t=performance.now(),p=s.turn;const result=choose(g,s,p===0?job.ha:job.hb,job.depth,p===0?ra:rb);const ms=performance.now()-t;
    if(p===0){nodesA+=result.nodes;msA+=ms;turnA++;}else{nodesB+=result.nodes;msB+=ms;turnB++;}s=apply(g,s,result.edge);moves++;}
  return {...job,a:s.a,b:s.b,winner:winner(s),moves,nodesA,nodesB,msA,msB,turnA,turnB};
}
export function summarize(rows){
  const out=HEURISTICS.map(h=>({id:h.id,name:h.name,games:0,wins:0,losses:0,draws:0,points:0,against:0,nodes:0,ms:0,turns:0}));
  for(const r of rows)for(const p of ['A','B']){const a=p==='A',o=out.find(x=>x.id===(a?r.ha:r.hb));o.games++;if(r.winner==='draw')o.draws++;else if(r.winner===p)o.wins++;else o.losses++;o.points+=a?r.a:r.b;o.against+=a?r.b:r.a;o.nodes+=a?r.nodesA:r.nodesB;o.ms+=a?r.msA:r.msB;o.turns+=a?r.turnA:r.turnB;}
  return out.map(o=>({...o,winRate:o.games?100*o.wins/o.games:0,scoreRate:o.games?100*(o.wins+.5*o.draws)/o.games:0,ratio:o.losses?(o.wins/o.losses).toFixed(2):o.wins?'∞':'—',avgMs:o.turns?o.ms/o.turns:0,avgNodes:o.turns?o.nodes/o.turns:0})).sort((a,b)=>b.scoreRate-a.scoreRate||(b.points-b.against)-(a.points-a.against)||a.avgNodes-b.avgNodes);
}
export function csv(rows){if(!rows.length)return '';const keys=Object.keys(rows[0]);return [keys.join(','),...rows.map(r=>keys.map(k=>'"'+String(r[k]??'').replaceAll('"','""')+'"').join(','))].join('\n');}
