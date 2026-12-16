import {plan,play} from '../../shared/experiment.js';
self.onmessage=({data})=>{try{const jobs=plan(data),rows=[];for(const job of jobs){rows.push(play(job));if(rows.length%5===0||rows.length===jobs.length)self.postMessage({type:'progress',completed:rows.length,total:jobs.length});}self.postMessage({type:'done',rows});}catch(e){self.postMessage({type:'error',message:e.message});}};
