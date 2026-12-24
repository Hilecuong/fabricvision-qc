"use strict";
const Report=(()=>{
  const labels={
    cycle:"Limiting cycle (s)",capacity:"Capacity (pcs/h)",efficiency:"Balance (%)",
    delay:"Balance delay (%)",smv:"SMV (min)",takt:"Takt (s)",output:"Output (pcs)",
    throughput:"Throughput (pcs/h)",wip:"End WIP (pcs)",average:"Mean WIP (pcs)",
    lead:"Lead time (s)",waiting:"Waiting (s)",idle:"Idle + starved (s)",
    blocked:"Blocked (s)",productivity:"Pcs / labor hour",target:"Target met (%)",little:"Flow × lead (pcs)"
  };
  function bottleneck(l) {
    return l.stations.filter(s=>!s.operator || s.cycle===l.plan.cycle).map(s=>s.name).join(", ");
  }
  function comparison(trial) {
    const values=trial.lines.map(l=>({...l.plan,...l.metrics()}));
    return [["Measure","Original","Proposed"],["Constraint",...trial.lines.map(bottleneck)],
      ...Object.entries(labels).map(([key,label])=>[label,...values.map(v=>v[key]??"—")])];
  }
  function tables(trial) {
    const l=trial.current, c=l.config, move=trial.lines[1].plan.move;
    const notes=[
      ["Simulated production scenario."],["Results require validation on an actual production line."],
      ["Selected",trial.index?"Proposed":"Original"],["Net elapsed (s)",l.time],
      ["Assumptions","FIFO, empty start, instant transfers, no scrap. Breaks excluded."],
      ["Limitations","Standard times assumed. Check training, handling and fatigue."],
      ["Proposal",move?"Transfer "+move+" s of Collar prep to Shoulder":"Keep current allocation"],
      ["Collar outage","Centered on net shift. Minutes."],
      ["Units","shift and breaks in minutes, cycles in seconds, buffer in pieces per queue"],
      ...Object.entries(c).map(([k,v])=>[k,Array.isArray(v)?v.join(" / "):String(v)])];
    const compare=comparison(trial);
    const stations=[["Line","Station","Operator","Effective s","Processed","Running s","Idle s","Starved s","Blocked s","Down s","Absent s","Utilization %","Queue","State"]];
    trial.lines.forEach((line,i)=>{
      const m=line.metrics();
      for (const s of line.stations) stations.push([i?"Proposed":"Original",s.name,s.operator,s.cycle,
        s.completed,s.Running,s.Idle,s.Starved,s.Blocked,s.Breakdown,s.Absent,m.utilization[s.id]??"—",s.queue.length,s.state]);
    });
    return {Shift:[...notes,...compare.map(row=>[row[0],row[trial.index+1]])],
      Stations:[...notes,...stations],Comparison:[...notes,...compare,...stations]};
  }
  function csv(rows) {
    return "\ufeff"+rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(",")).join("\r\n");
  }
  return {tables,csv,comparison,bottleneck};
})();
if(typeof module!=="undefined") module.exports=Report;
