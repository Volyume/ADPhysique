// Keep decisions immutable. Only local calendar dates and aggregate diary entries are needed.
export function day(ms) {
  const d = new Date(ms);
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
export function shift(key, n) {
  const d = new Date(key+'T12:00:00');
  d.setDate(d.getDate()+n);
  return day(d);
}
export function targets(t) {
  if (!Number.isFinite(t?.targetKcal) || t.targetKcal <= 0) return null;
  const {targetKcal,proteinG,carbsG,fatG,phase} = t;
  return {targetKcal,proteinG,carbsG,fatG,phase};
}
export function allocations(rows, changes, holds = []) {
  if (!rows?.length || !Array.isArray(changes)) return null;
  const map = new Map(changes.map(c => [c.muscle,c.plannedSets]));
  if (map.size !== changes.length || [...map.keys()].some(m => !rows.some(r => r.muscle === m))) return null;
  const blocked = new Set(holds);
  const parts = rows.map(({muscle,planned_sets:before,mrv}) => {
    const after = map.has(muscle) ? map.get(muscle) : before;
    return {muscle,before,after,held:blocked.has(muscle),limit:mrv};
  });
  if (new Set(parts.map(p=>p.muscle)).size !== rows.length ||
      parts.some(p => !p.muscle || ![p.before,p.after].every(n=>Number.isInteger(n)&&n>=0))) return null;
  return parts;
}
export function snapshot({userId,weekStart,at,checkin,stats,intake,nutrition,answer,records,result,previous}) {
  const {finished,finishedWorkouts,completed,planned,plannedIsEstimate,constraintExcusedSessions} = stats;
  const {stressScore,energyScore,sorenessScore,calsAdherence} = checkin;
  const {full,daysLogged,avgKcal,reviewWindow} = intake;
  const revision = [weekStart,checkin.id,checkin.updatedAt,checkin.createdAt,stressScore,energyScore,sorenessScore,calsAdherence,checkin.trainingPerformance,checkin.sleepHours].join('|');
  const prior = previous?.reviewEvidence;
  const original = prior?.owner === userId && prior.revision === revision ? prior.original : null;
  const food = !intake.readFailed && reviewWindow ? {daysLogged,avgKcal,full,answer:answer.answer,...reviewWindow} : null;
  const facts = {at, food, target:targets(nutrition),stressScore,energyScore,sorenessScore,calsAdherence,
    attendance:{finished,finishedWorkouts,completed,planned,plannedIsEstimate,constraintExcusedSessions},
    records:records.length===result.prsThisWeek && records.every(Boolean) ? records : null,
    reasons:result.reviewReasons,reason:result.primary?.reasonKey,calorieNote:result.adjustments?.calories?.note,
    trainingNote:result.adjustments?.training?.note,holds:result.heldDecisions?.map(h=>h.code),
    rate:result.trend?.coachingRatePct,goal:result.trend?.goalRatePct};
  return {version:1,owner:userId,weekStart,revision,original:original||facts,current:facts};
}
export function periods(food, key='targetKcal') {
  const result=[];
  for (const row of food?.days || []) {
    if (!row.full || !Number.isFinite(row[key]) || !Number.isFinite(row.target?.[key])) return [];
    const target=row.target[key];
    let part=result[result.length-1];
    if (!part || part.target!==target) {
      part={from:row.date,target,total:0,count:0}; result.push(part);
    }
    part.to=row.date; part.count++; part.total+=row[key];
  }
  return food?.days?.length===7 ? result : [];
}
