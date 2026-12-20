"use strict";

const regularSkills = [
  [100, 80,  0,  0,  0],
  [ 80,100,  0,  0,  0],
  [  0,  0,100, 80,  0],
  [  0,  0, 80,100, 80],
  [  0,  0,  0, 80,100],
  [100,  0,  0,  0, 80]
];
const operatorIds = ["A","B","C","D","E","F"];

function initStaffing() {
  const header = ["Operator","On shift",...operations];
  $("skills").innerHTML = "<thead><tr>" + header.map(x=>"<th scope='col'>"+x+"</th>").join("") +
    "</tr></thead><tbody>" + operatorIds.map((id,i)=>
      `<tr><th scope="row">${id}${i===5?" · Relief":""}</th>
      <td><select id="available${i}" aria-label="Operator ${id} on shift"><option value="1">Yes</option><option value="0">No</option></select></td>` +
      operations.map((task,j)=>`<td><select id="skill${i}-${j}" aria-label="Operator ${id}, ${task}">
      ${[0,60,80,90,100].map(n=>`<option value="${n}">${n?n+"%":"—"}</option>`).join("")}
      </select></td>`).join("")+"</tr>").join("")+"</tbody>";
  loadTeam("absence");
  for (const key of ["fullTeam","absence","trained"]) {
    $(key).onclick = () => {loadTeam(key);render();};
  }
  $("skills").oninput = () => {
    for (const key of ["fullTeam","absence","trained"]) $(key).setAttribute("aria-pressed","false");
  };
}

function loadTeam(key) {
  for (const preset of ["fullTeam","absence","trained"]) $(preset).setAttribute("aria-pressed",String(key===preset));
  regularSkills.forEach((skills,i)=>{
    $("available"+i).value = i === (key==="fullTeam" ? 5 : 1) ? "0":"1";
    skills.forEach((rate,j)=>$("skill"+i+"-"+j).value = rate);
  });
  if (key==="trained") $("skill5-1").value = "100";
}

function teamData() {
  return operatorIds.map((id,i)=>({
    id, present:$("available"+i).value==="1",
    rates:operations.map((_,j)=>Number($("skill"+i+"-"+j).value))
  }));
}

// Six people and five stations give at most 720 complete assignments.
function assignTeam(team,times) {
  let best = null;
  function search(ids,cycles,moves) {
    const j = ids.length;
    if (j===times.length) {
      const slow = Math.max(...cycles);
      const total = sum(cycles);
      if (!best || slow < best.slow || (slow === best.slow &&
          (moves < best.moves || (moves === best.moves && total < best.total)))) {
        best = {ids,cycles,moves,slow,total};
      }
      return;
    }
    team.forEach(({present,rates},i)=>{
      if (!present || !rates[j] || ids.includes(i)) return;
      search([...ids,i],[...cycles,times[j]*100/rates[j]],moves+Number(i!==j));
    });
  }
  search([],[],0);
  return best;
}

function renderStaffing(times) {
  const team = teamData();
  const plan = times && assignTeam(team,times);
  team.forEach((person,i)=>{
    $("available"+i).closest("tr").classList.toggle("off",!person.present);
    operations.forEach((_,j)=>{
      const field = $("skill"+i+"-"+j);
      field.closest("td").classList.toggle("assigned",plan?.ids[j]===i);
      field.disabled = !person.present;
    });
  });
  const output = $("staffPlan");
  const note = $("staffImpact");
  output.replaceChildren();
  note.classList.toggle("blocked",!plan);
  if (!times) {
    note.textContent = "Correct the highlighted input to recalculate coverage.";
    return;
  }
  if (!plan) {
    const present = team.filter(p=>p.present);
    const missing = operations.filter((_,j)=>!present.some(p=>p.rates[j]));
    note.textContent = "No complete assignment. " + (missing.length ?
      "No qualified cover for "+missing.join(", ")+"."
      : present.length<5 ? "Only "+present.length+" operators available. Five are needed."
      : "Some stations depend on the same operator. Add qualified cover or try another team.");
    return;
  }
  plan.ids.forEach((i,j)=>{
    const card = document.createElement("div");
    const limit = plan.cycles[j]===plan.slow;
    card.classList.toggle("limiting",limit);
    card.innerHTML = `<span>${operations[j]}</span><strong>${team[i].id} · ${fmt(plan.cycles[j])} s</strong>
      <span>${limit?"Bottleneck":i===j?"Regular":"Cover"}</span>`;
    output.append(card);
  });
  const base = Math.floor(28800/Math.max(...times));
  const capacity = Math.floor(28800/plan.slow);
  note.textContent = fmt(capacity)+" gross pcs per shift · "+fmt(3600/plan.slow)+" pcs/h. " +
    (capacity===base ? "Full reference capacity." : fmt(base-capacity)+" fewer pieces than the fully qualified team ("+fmt(base)+").") +
    " Recorded first-pass output stays unchanged.";
}

function staffingRows(times) {
  const team = teamData();
  const plan = assignTeam(team,times);
  return [
    ["Operator","Available",...operations.map(op=>op+" (%)")],
    ...team.map(p=>[p.id,p.present?"Yes":"No",...p.rates]),
    ["Station","Operator","Base seconds","Assigned seconds"],
    ...operations.map((op,j)=>[op,plan?team[plan.ids[j]].id:"Unassigned",times[j],plan?plan.cycles[j]:"N/A"]),
    ["Gross capacity (pcs/8h)",plan?Math.floor(28800/plan.slow):"No complete assignment"],
    ["Reference (pcs/8h)",Math.floor(28800/Math.max(...times))]
  ];
}
