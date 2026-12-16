import fs from 'node:fs';
import {plan,play,summarize,csv} from '../shared/experiment.js';
const [games='100',depth='3',size='3',seed='4383']=process.argv.slice(2);
const settings={games:Number(games),depth:Number(depth),size:Number(size),seed:Number(seed)};
const jobs=plan(settings),rows=[];
for(const job of jobs){rows.push(play(job));if(rows.length%100===0||rows.length===jobs.length)console.log(`${rows.length}/${jobs.length}`);}
const summary=summarize(rows);fs.mkdirSync('results',{recursive:true});fs.writeFileSync('results/ai-games.csv',csv(rows));fs.writeFileSync('results/ai-summary.csv',csv(summary));fs.writeFileSync('results/ai-experiment.json',JSON.stringify({engineVersion:2,settings,rows,summary},null,2));console.table(summary.map(({id,games,wins,losses,draws,ratio,scoreRate,avgMs})=>({id,games,wins,losses,draws,ratio,scoreRate:scoreRate.toFixed(2),avgMs:avgMs.toFixed(3)})));
