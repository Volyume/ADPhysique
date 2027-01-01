// Shared by the app and edge handler. The writer sees only the names of
// verified relationships. Each allowed sentence has the same truth conditions.
// Placeholders are filled on device after checking the entire answer.
const phrases={
  intakeAverage:['You averaged {average} a day.', 'Your daily average was {average}.'],
  changedTarget:['The latest target of {target} only started on {date}. Comparing it with the whole week would be misleading.',
    'Use the target for each day. The {target} target only applied from {date}.'],
  matchedPeriods:['You met the average for each period.', 'Each period’s average matched its target.'],
  fullAverage:['Your full days averaged {average}.','Counting only full days gives {average} a day.'],
  allLogged:['The coach also checked all {days} logged days before deciding.', 'For the safety check the coach included all {days} logged days.'],
  recoveryScores:['You rated energy {energy} and soreness {soreness}, both out of five.', 'Your energy was {energy} out of five and soreness was {soreness} out of five.'],
  recoveryReason:['{fact}', 'The reason for the recovery week\n{fact}'],
  sparse:['Only {days} full days counted. That average alone cannot establish how the week went.',
    'With just {days} full days, the average alone cannot tell us about the whole week.'],
  scheduledSets:['Your plan already includes {before} sets next week.', 'Next week is currently scheduled for {before} sets.'],
  optionalPause:['If you accept the pause, you’ll have {after} sets instead.', 'The pause would leave you with {after} sets if you accept it.'],
  mixedRecovery:['Training progress was good, but recovery was low.', 'Your training went well while recovery was low.'],
  unchangedResult:['The coach checks both, so the overall result stayed unchanged.', 'Both count towards the assessment. The result stayed unchanged.'],
  matchedIntake:['Your full days averaged your target of {average}.', 'You met your daily target of {average} on average.'],
  trendGoal:['Your trend was {rate} per week against a goal of {goal}.','Your weekly goal was {goal}. Your actual trend was {rate}.'],
  pendingCalories:['The proposed {target} is waiting for your choice.', 'You still need to decide whether to accept {target}.'],
  stressHold:['The coach held sets because you rated stress {stress} out of five.', 'Your stress rating of {stress} out of five was why the coach held sets.'],
  acceptedSets:['The areas shown went from {before} to {after} sets.', 'Across these areas you accepted a change from {before} to {after} sets.'],
  weeklyLimit:['{muscle} reached its weekly limit of {limit} sets.', 'The weekly limit for {muscle} is {limit} sets. You reached it.']
};
for(const [id,heading] of Object.entries({
  food:'What you ate',protein:'Protein',fat:'Fat',carbs:'Carbohydrates',coverage:'Which days counted',
  calories:'Your calorie decision',targets:'Your macro targets',sessions:'Sessions finished',sets:'Your weekly sets',
  recovery:'Your recovery',trend:'Progress against your goal',status:'Where your choices stand',records:'Personal bests',
  result:'What we can tell so far',compare:'Comparing check-ins',break:'Your diet break'
}))phrases[id]=['{fact}',heading+'\n{fact}'];

export function validSubjects(ids) {
  return Array.isArray(ids)&&ids.length>=2&&ids.length<=6&&new Set(ids).size===ids.length&&
    ids.every(id=>typeof id==='string'&&Object.prototype.hasOwnProperty.call(phrases,id));
}
export function optionsFor(ids) {
  return ids.map(id=>phrases[id]);
}
export function validComposition(ids,lines) {
  return validSubjects(ids)&&Array.isArray(lines)&&lines.length===ids.length&&
    ids.every((id,i)=>phrases[id].includes(lines[i]));
}
export function renderComposition(parts,lines) {
  if(!Array.isArray(parts)||!validComposition(parts.map(p=>p.id),lines))return null;
  let complete=true;
  const result=lines.map((line,i)=>line.replace(/\{(\w+)\}/g,(_,key)=>{
    const value=parts[i].values[key];
    if(typeof value!=='string'||!value.trim())complete=false;
    return value;
  }));
  return complete?result.join('\n\n'):null;
}
