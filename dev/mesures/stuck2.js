const fs=require('fs');const {createGame}=require(require('path').join(__dirname,'../../sim/sim'));
const g=createGame({seed:1});const w=g.w;g.eval(fs.readFileSync(require('path').join(__dirname,'../../bot/core.js'),'utf8'));
let last=0,same=0;
for(let m=0;m<300;m++){g.advance(60000); if(w.milestoneFlag>=15){console.log('finished at',m);break;}
 if(w.spaceFlag===1 && w.clips===last){same++;} else same=0; last=w.clips;
 if(same===3){console.log('frozen at min',m,'clips',w.clips.toExponential(3),'probes',w.probeCount,'unused',w.unusedClips.toExponential(3),'avail',w.availableMatter,'found',w.foundMatter.toExponential(3),'wire',w.wire,'acq',w.acquiredMatter,'harv',w.harvesterLevel,'wd',w.wireDroneLevel,'fact',w.factoryLevel,'launch',w.probeLaunchLevel,'probeCost',w.probeCost,'design',[w.probeSpeed,w.probeNav,w.probeRep,w.probeHaz,w.probeFac,w.probeHarv,w.probeWire,w.probeCombat].join(','),'trust',w.probeTrust,w.maxTrust,'drift',w.drifterCount,'P/M',w.processors,w.memory,'ops',w.operations);
  console.log('projects:',w.activeProjects.map(p=>p.title.trim()+' '+p.priceTag).join(' | '));console.log(w.__paperclip.stats().log.slice(-15).join('\n'));break;}}
