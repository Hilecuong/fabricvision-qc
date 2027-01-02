"use strict";
(() => {
  const examples = [data.samples[0], data.samples[2]];
  const preview = boxNode(examples[0].boxes[0]);
  el("preview-box").append(preview);
  let step = -1;
  const next = el("next-tour");
  function focusSection(id) {
    const section = el(id);
    section.tabIndex = -1;
    section.focus({preventScroll:true});
    section.scrollIntoView({block:"start"});
  }
  function end() {
    step = -1;
    next.hidden = el("tour").hidden = true;
    el("inspection").classList.remove("guided");
  }
  function open(index) {
    if (index === 0) new Image().src = examples[1].image;
    step = index;
    el("tour").hidden = false;
    el("inspection").classList.add("guided");
    el("takeaway").hidden = next.hidden = true;
    thresholdInput.value = "25";
    el("overlay").checked = true;
    selectSample(examples[index]);
    el("step").textContent = index ? "02 / 03   Check a false alarm" : "01 / 03   Inspect a hole";
    el("instruction").textContent = index
      ? "Sample C is labeled clean. Compare the box with the fabric and choose OK · Pass to override the flag."
      : "Check the green box on Sample A. Choose Hole under Defect type, then select NG · Fail.";
    focusSection("tour");
  }
  el("start-tour").onclick = () => open(0);
  el("free-mode").onclick = end;
  el("exit-tour").onclick = () => {end();focusSection("inspection")};
  el("samples").addEventListener("click",end);
  el("rechecks").addEventListener("click",end);
  document.addEventListener("review-saved",()=>{
    el("takeaway").hidden = true;
    if (step < 0) return;
    next.textContent = step ? "See shift report →" : "Next · Check Sample C →";
    next.hidden = false;
    next.focus({preventScroll:true});
    next.scrollIntoView({block:"nearest"});
  });
  next.onclick = () => {
    if (step === 0) return open(1);
    end();
    el("takeaway").hidden = false;
    const c = reviews.get(examples[1].id);
    const a = reviews.get(examples[0].id);
    el("outcome").textContent = "You marked A as " + a.decision + " and C as " + c.decision +
      ". A has a hole. C is clean. " +
      (c.flagged ? "The model raised a false alarm on C." : "At your saved threshold the model did not flag C.") +
      (reviews.size > 2 ? " Totals include your other reviews." : " Other samples are optional.");
    focusSection("shift");
  };
})();
