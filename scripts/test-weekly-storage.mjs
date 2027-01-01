// Exercise the shipped SQL and the actual food window in SQLite without a device.
// Run from the repository root on Node 24. No network, users or external database.
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import test from 'node:test';
import {randomUUID} from 'node:crypto';
import {day,shift,targets,periods} from '../src/lib/review/evidence.js';
const read=p=>readFileSync(new URL('../src/lib/'+p,import.meta.url),'utf8');
const dbSource=read('database.js'), food=read('food/db.js');
const block=(s,start,end)=>{
  const i=s.indexOf(start),j=s.indexOf(end,i);
  assert.ok(i>=0&&j>i,start);
  return s.slice(i,j);
};
function database(){
  const d=new DatabaseSync(':memory:');
  d.exec(block(dbSource,'CREATE TABLE IF NOT EXISTS weekly_target_history','CREATE TABLE IF NOT EXISTS effective_maintenance_memos'));
  d.exec(`ALTER TABLE nutrition_targets ADD COLUMN goal TEXT;
    ALTER TABLE nutrition_targets ADD COLUMN protein_approach TEXT;
    CREATE TABLE daily_intake_rollups(user_id,entry_date,kcal_total,protein_g,carbs_g,fat_g,entries_count);
    CREATE TABLE food_entries(id,user_id,entry_date,kcal,protein_g,carbs_g,fat_g,meal_slot,deleted_at,is_planned,food_ref);
    CREATE TABLE tracker_links(user_id,entry_id,macros_known);`);
  return {exec:q=>d.exec(q),runAsync:async(q,args)=>d.prepare(q).run(...args),
    getFirstAsync:async(q,args)=>d.prepare(q).get(...args),getAllAsync:async(q,args)=>d.prepare(q).all(...args)};
}
// Supply only the Expo handle, clock and calendar dependencies to these source functions.
function connect(d,now){
  const save=Function('require','uid','Date',
    block(dbSource,'async function saveNutritionTargetsInTx','export async function getNutritionTargets')+
    '\nreturn saveNutritionTargetsInTx;')(()=>({day,targets,reviewing:true}),randomUUID,{now});
  const rules=read('food/fullDays.js');
  const code=[
    block(rules,'export const FULL_DAY_TARGET_SHARE','export function isFullDayOfEntries'),
    block(rules,'export function fullDaysOf','export function coachingIntake'),
    block(food,'const SYNCED_ENTRIES_SQL','export async function getRollupForDay'),
    block(food,'const MEALS_LOGGED_SQL','export async function getRollupsForRange'),
    block(food,'export async function getRecentIntakeSummary','// ─── food_favourites'),
  ].join('\n').replaceAll('export ','');
  const summary=Function('require','db','todayLocalKey','localDayKey','parseLocalDay','addLocalCalendarDays',
    code+'\nreturn getRecentIntakeSummary;')(()=>({shift}),async()=>d,()=>day(now()),day,
    k=>new Date(k+'T12:00:00'),(dt,n)=>new Date(shift(day(dt),n)+'T12:00:00'));
  return {save,summary};
}
test('Dated targets, isolated accounts, undo and absence of inferred history',async()=>{
  const d=database();
  let now=Date.parse('2026-12-21T12:00:00');
  const {save,summary}=connect(d,()=>now);
  const write=(id,kcal)=>save(d,id,{targetKcal:kcal,proteinG:180});
  await write('A',2600);
  await write('B',2100);
  now=Date.parse('2026-12-25T12:00:00');
  await write('A',2475);
  for(let i=0;i<7;i++)await d.runAsync('INSERT INTO daily_intake_rollups VALUES(?,?,?,?,?,?,?)',
    ['A',shift('2026-12-21',i),i<4?2600:2475,180,265,70,1]);
  now=Date.parse('2026-12-28T12:00:00');
  const full=await summary('A',null,true);
  assert.equal(full.daysLogged,6);
  assert.equal(full.full.daysLogged,7);
  assert.deepEqual(periods(full.reviewWindow).map(p=>p.total),[10400,7425]);
  assert.equal((await summary('B',null,true)).daysLogged,0);
  assert.equal((await summary('B',null,true)).reviewWindow.days[0].target.targetKcal,2100);
  assert.equal((await summary('B','2026-12-20',true)).reviewWindow.days[6].target,null);
  d.exec('BEGIN');
  await write('A',2200);
  d.exec('ROLLBACK');
  assert.equal((await d.getFirstAsync("SELECT target_kcal FROM nutrition_targets WHERE user_id='A'",[])).target_kcal,2475);
  assert.equal((await d.getAllAsync("SELECT * FROM weekly_target_history WHERE user_id='A'",[])).length,2);
  await write('A',2600);
  assert.equal((await summary('A',null,true)).reviewWindow.days[6].target.targetKcal,2475);
});
test('A synced calorie-only day supplies no protein evidence',async()=>{
  const d=database();
  const {summary}=connect(d,()=>Date.parse('2026-12-28T12:00:00'));
  d.exec(`INSERT INTO daily_intake_rollups VALUES('A','2026-12-27',2200,0,0,0,1);
    INSERT INTO food_entries VALUES('e','A','2026-12-27',2200,0,0,0,'meal',NULL,0,'quick:sync:test');`);
  const row=(await summary('A',null,true)).reviewWindow.days[6];
  assert.equal(row.full,true);
  assert.equal(row.proteinG,undefined);
  assert.equal((await summary('A')).reviewWindow,undefined);
});
