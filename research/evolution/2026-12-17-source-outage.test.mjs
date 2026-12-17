const cases=[{found:0,sourceFailures:[]},{found:0,sourceFailures:["cooldown"]},{found:2,sourceFailures:["partial"]},{found:2,sourceFailures:[]},{found:0,sourceFailures:["502"]}];
const expected=["empty","failed","partial","data","failed"];
const classify=r=>r.sourceFailures.length?(r.found?"partial":"failed"):(r.found?"data":"empty");
const baseline=r=>r.found?"data":"empty";
if(cases.filter((r,i)=>baseline(r)===expected[i]).length!==2||cases.filter((r,i)=>classify(r)===expected[i]).length!==5)throw Error("regression");
if(Array.from({length:25},()=>cases[1]).filter(r=>classify(r)==="failed").length!==25)throw Error("outage regression");
console.log("5/5; baseline 2/5; outage 25/25");
