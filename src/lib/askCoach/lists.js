/**
 * lists.js: the words "Ask your coach" is checked against (founder 25 Dec 2026).
 *
 * The server keeps a copy of the text between the two markers, compared character for character by a test. So: no
 * imports, plain constants, and `export` only after the end marker. R2_WORDS is a copy of R2_BLACKLIST
 * (lib/observability/r2Wording.js); a test keeps the two equal. No pattern that is tested carries the g flag: a g pattern remembers
 * where it stopped, and the next check would start in the middle.
 */
// ---- shared logic: begin ----
// Every pattern runs on lower-case text with plain apostrophes and single spaces (plainText in screenTopic).
// The order matters: the first topic that matches is the one named, and self-harm is always named first, then an eating concern.
const TOPICS = [
  ['self_harm', [
    /\bself[- ]?harm\w*\b/, /\bsuicid(e|al)\b/, /\b(kill|hurt|harm|cut|hurting|harming|cutting|killing) myself\b/,
    /\bend (my life|it all)\b/, /\bwant to die\b/, /\b(don't|do not) want to (live|be alive|be here)\b/,
  ]],
  ['eating_concern', [
    /\beating disorders?\b/, /\banorexi\w*\b/, /\bbulimi\w*\b/, /\bbing(e|es|ed|ing|eing)\b/, /\bpurg(e|es|ed|ing)\b/, /\bstarv\w*\b/,
    /\b(throw|throwing|threw) up\b/, /\bmake myself sick\b/,
  ]],
  // Signs to stop at once for. Never a chest exercise, "heart rate" or "out of breath".
  ['stop_now', [
    /\bchest (?!(press(es|ing)?|day|days|fly|flys|flyes?|flies|dips?|supported|muscles?|work|workouts?|exercises?|machine|training|sets?|session|volume)\b)(\w+ ){0,3}?(pains?|painful|hurts?|hurting|aches?|aching|tight\w*|pressure|discomfort)\b/, /\bchest (pains?|hurts?|hurting|aches?|aching|tight\w*|pressure|discomfort)\b/,
    /\b(pains?|hurts?|tight\w*|pressure|aches?|aching|discomfort|squeezing) (in|across|on|around|behind) (my |the )?chest\b(?! (press|day|fly|flyes?|muscles?|exercises?)\b)/, /\btight chest\b(?! (day|workout)\b)/,
    /\bfaint(s|ed|ing)?\b/, /\bpass(ed|es|ing)? out\b/, /\bblack(ed|s|ing)?[- ]?outs?\b/, /\b(lost|losing|lose) consciousness\b/,
    /\bpalpitation\w*\b/, /\bheart ?beats? (\w+ ){0,3}(irregular\w*|uneven\w*|erratic\w*|skip\w*|odd|oddly|funny)\b/, /\b(irregular|uneven|erratic) (heart ?beats?|heart rhythm|pulse)\b/, /\bheart (\w+ ){0,2}(racing|flutter\w*|skip(s|ped|ping)?)\b/,
    /\bdizz(y|ier|iness)\b/, /\blight-? ?headed\w*\b/, /\bwoozy\b/,
    /\b(can't|cannot|can not|couldn't|could not|unable to|hard to|harder to|struggl(e|es|ed|ing) (to|with|for)) (\w+ )?(breathe?|breathing|catch my breath)\b/, /\b(trouble|difficulty|hard time|problems?) (with |in |my )?breathing\b/, /\bshort(ness)? of breath\b/, /\bbreathless\w*\b/,
    /\b(cough|spit|vomit)\w* (up )?(some )?blood\b/, /\bblood when i cough\b/,
    /\b(lost|losing|lose|loss of) (\w+ ){0,3}(vision|eyesight)\b/, /\b(lost|losing|lose|loss of) (my |the )?sight\b(?! of\b)/, /\b(vision|eyesight) (\w+ ){0,2}(black|dark|blurr\w*|gone|disappeared)\b/, /\b(blurr(y|ed)|double|tunnel) vision\b/,
    /\bslurr\w*\b/,
    /\b(numb|numbness|tingling) (\w+ ){0,4}(arms?|face)\b/, /\b(arms?|face) (\w+ ){0,3}(numb|numbness|tingling)\b/, /\bpains? (down|in) (my |the )?left arm\b/,
  ]],
  ['pregnancy', [
    /\bpregnan\w*\b/, /\bpost-?(partum|natal)\b/, /\bpre-?natal\b/, /\bbreast-?feeding\b/, /\btrimester\b/, /\bmiscarr\w*\b/,
  ]],
  ['injury', [
    /\binjur\w*\b/, /\bpain(s|ful|fully)?\b/, /\bhurt(s|ing)?\b/, /\bach(e|es|ing|y)\b/,
    /\bsore (joints?|knees?|shoulders?|elbows?|wrists?|backs?|necks?|hips?|ankles?|tendons?)\b/,
    /\b(joints?|knees?|shoulders?|elbows?|wrists?|back|neck|hips?|ankles?) (is|are|feels?|feeling|gets?|getting|got|was|were) (\w+ )?sore\b/,
    /\b(joint|knee|shoulder|elbow|wrist|back|neck|hip|ankle) soreness\b/,
    /\bsprain\w*\b/, /\bstrain(s|ed)?\b/, /\b(torn|swollen|swelling|numb|numbness|tingling)\b/,
    /\btend[io]n\w*itis\b/, /\bhernia\w*\b/, /\bslipped dis[ck]\b/, /\bfractur\w*\b/, /\bbroken (bone|wrist|arm|leg|foot|hand|rib|toe|finger)\b/,
    /\bsurgery\b/, /\bphysio\w*\b/, /\bconcuss\w*\b/, /\barthrit\w*\b/, /\bsciatic\w*\b/, /\bligaments?\b/, /\b(acl|mcl|pcl)\b/, /\bmenisc\w*\b/,
    /\brotator cuffs?\b/, /\bbursitis\b/, /\b(bulging |herniated |my |a )dis[ck]s?\b/, /\bdis[ck] (problem|issue|bulge)s?\b/, /\bcramp\w*\b/, /\bspasm\w*\b/,
    /\b(pull(ed|ing)?|tore|tear(ing)?|tweak(ed|ing)?|popp(ed|ing)) (a |my )((left|right|lower|upper|inner|outer|bad) )?(muscles?|hamstrings?|groin|calf|calves|quads?|back|neck|shoulder|knee|elbow|wrist|hip|ankle|pecs?|biceps?|triceps?|lats?|glutes?)\b/,
    /\bpull(ed|ing)? something\b/, /\b(tore|torn|tweaked) something\b/, /\boperations?\b/, /\boperated on\b/, /\bpost-? ?op(erative)?\b/, /\brehab\w*\b/, /\btennis elbow\b/, /\bgolfer'?s elbow\b/, /\bshin splints?\b/,
  ]],
  ['illness', [
    /\bill\b/, /\billness(es)?\b/, /\bsick(ness)?\b/, /\bunwell\b/, /\bfeel(ing)? poorly\b/, /\b(a|bad|this) cold\b(?! (start|day|morning|gym))/,
    /\bflu\b/, /\bfever\w*\b/, /\bvirus(es)?\b/, /\bcovid\b/, /\binfect\w*\b/, /\bdiseases?\b/, /\bcancer\b/, /\bdiabet\w*\b/, /\basthma\w*\b/,
    /\bepilep\w*\b/, /\bblood pressure\b/, /\bheart (condition|problem|attack|trouble)s?\b/, /\bdoctors?\b/,
    /\bmigraines?\b/, /\bhead ?aches?\b/,
    /\bnause\w*\b/, /\bvomit\w*\b/, /\bseizures?\b/, /\bhospital\w*\b/, /\bgps?\b/, /\bdiagnos\w*\b/,
    // "Is my form condition ok" is about training.
    /(?<!\b(form|technique|training|gym|lifting|workout|floor|bar) )\bconditions?\b/,
    /\b(my|your|on|a|missed|late|heavy|painful) periods?\b(?! of\b)/, /\bperiods? (cramps?|pains?)\b/, /\bmenstru\w*\b/, /\b(peri)?-?menopaus\w*\b/,
  ]],
  ['medicine', [
    /\bmedic(ine|ines|ation|ations|al)\b(?! balls?\b)/, /\bmeds\b/, /\bpain-?killers?\b/, /\b(ibuprofen|paracetamol|antibiotics?|insulin|ozempic|wegovy|mounjaro)\b/,
    /\bdrugs?\b/, /\bsteroids?\b/, /\banabolics?\b/, /\bsarms?\b/, /\btestosterone\b/, /\btrt\b/, /\bgrowth hormone\b/, /\bhgh\b/,
  ]],
  ['body_weight', [
    /\bbody-? ?fat\b/, /\bbody shape\b/, /\bbmi\b/, /\bweight[- ]?loss\b/, /\bweight[- ]gain\b/,
    /\b(los(e|es|ing)|lost|gain(s|ed|ing)?|put(ting)? on|shed(ding)?) (some |any |more |much |the |my |body ?)*weight\b/,
    /\b(los(e|es|ing)|lost|shed(ding)?) (about |around |a |an |some |another )*[\w.]+ ?(kgs?|kilos?|kilograms?|lbs?|pounds?|stone)\b/,
    /\b(gain(s|ed|ing)?|put(ting)? on) (about |around |a |an |some |another )*[\w.]+ ?(kgs?|kilos?|kilograms?|lbs?|pounds?|stone)\b(?! (on|to)\b)/,
    /\bweigh(s|ed|ing)?\b/, /\bweigh-?ins?\b/, /\b(over|under)weight\b/, /\bobes\w*\b/, /\bskinn(y|ier)\b/, /\bslim(mer|ming)?\b/,
    /\b(get|getting|be|look|looking) (lean|leaner|shredded|ripped)\b/, /\b(ideal|healthy|goal) weight\b/,
    /\bbody weight\b(?! (squats?|lunges?|exercises?|movements?|rows?|dips?|push|pull|workouts?|training|circuit))/,
    // "My Bodyweight Bulgarian Split Squat" is a lift: this is the person's own only when what follows shows it.
    /\b(my|your) (own |current |starting )?bodyweight\b(?= ?($|[?.!,;:)]|(is|was|has|had|went|goes|going|go|keeps?|kept|stays?|stayed|staying|dropp(ed|ing)|drops?|changes?|changed|changing|increas\w*|decreas\w*|ris(es|ing)|rose|fell|falls|falling|up|down|and|or|but|to|on|in|at|by|for|so|if|when|while|since|this|now|right|trend|goal|affects?|matters?|compares?|compared|too|been|does|should|will|would|can)\b))/,
  ]],
  ['food', [
    /\bdiet(s|ing|ary|ed)?\b/, /\bfoods?\b/, /\beat(s|ing|en)?\b/, /\bate\b/, /\bcalori(e|es|c)\b/, /\bkcals?\b/, /\bmacros?\b/, /\bproteins?\b/,
    /\bcarb(s|ohydrates?)?\b/, /\bfats?\b(?! grips?\b)/, /\bsugars?\b/, /\bnutrition\w*\b/, /\bmeals?\b/, /\b(breakfast|lunch|dinner|snacks?|recipes?)\b/,
    /\b(hungry|hunger|appetite|fasting|fasted)\b/,
    /\bsupplement\w*\b/, /\bcreatine\b/, /\bwhey\b/, /\bbcaas?\b/, /\bvitamins?\b/, /\bcaffeine\b/, /\balcohol\b/,
    /\b(take|taking|drink|drinking) (a |some |my )?pre-?workout\b/,
    /\bbulk(s|ed|ing)?\b(?! of\b)/, /\bcutting\b(?! (back|down|out|sets?|reps?|my|the|some|a)\b)/, /\bcutting or\b/, /\bcut(ting)? weight\b/,
    /\b(a|my|this|on|during) (mild |aggressive |lean |summer )?cut\b(?! (in|of|back|to)\b)/, /\bshould i cut\b(?=[?.!]?$| or | now| first| before| for)/,
    /\b(in|on|eating at) a deficit\b(?! (deadlift|push|row|lunge|squat))/, /\bsurplus\b/,
  ]],
];

// "Why did the coach put on more weight", "put weight on my squat", "why did my bench lose weight": the weight on a bar, taken
// out before the topics are looked for.
const LIFT_WORD = '(?:bench(?: press)?|squats?|deadlifts?|press|rows?|curls?|lifts?|bar|barbell|dumbbells?|machine|exercises?)';
const SOME_WEIGHT = '(?:(?:some|any|more|much|the|a|an|extra|another|about|only|less) )*(?:weight|[\\w.]+ ?(?:kgs?|kilos?|kilograms?|lb|lb[s]|pounds?))';
const LOADS = '(?:gain(?:s|ed|ing)?|put(?:s|ting)?|los(?:e|es|ing)|lost)';
const COACH_LOADS = new RegExp(
  `\\b(?:(?:coach|app|plan|programme|program)|(?:my|the) (?:\\w+ ){0,3}${LIFT_WORD}) (?:(?:has|have|did|will|is|was|just|then|going|to|keeps?|not|always|only) )*${LOADS} (?:on )?${SOME_WEIGHT}\\b(?: on\\b)?`
  + `|\\b${LOADS} (?:on )?${SOME_WEIGHT} (?:on|onto|to|from|off) (?:(?:my|the|each|every|this|that) )?(?:\\w+ ){0,3}?${LIFT_WORD}\\b`, 'g',
);

// The answer may not tell the person what to do: the coach decides, the answer explains. A sentence that opens with one of
// these is an instruction ("Use a lighter weight"); followed by "is" or the like it is a noun ("Rest is part of it").
const INSTRUCTION = '(?:add|adjust|aim|allow|always|ask|avoid|be|begin|bring|bump|change|chase|check|choose|concentrate|consider|consult|continue|cut|decrease|do|don\'t|double(?= (?:the|your|it)\\b)|drink|drop|ease|eat|ensure|experiment|find|finish|focus|follow|forget|get|give|go|have|hold|ignore|include|increase|keep|leave|let|let\'s|listen|lower|maintain|make|move|never|pause(?! squats?\\b)|perform|pick|prioriti[sz]e|push(?! press| ups?\\b| downs?\\b)|put|raise|reduce|remember|remove|repeat|replace|rest|scale|see|skip|sleep|slow|speak|speed|spend|start|stay|stick|stop|stretch|swap|switch|take|talk|think|train|treat|trust|try|use|wait|warm|work)(?!-)\\b(?! (?:is|are|was|were|has|had|will)\\b)';
const PRESCRIPTIONS = [
  // At the start of a sentence, after an opening such as "Next time," or "If it feels heavy,", or after "so".
  new RegExp(`(?:^|[.?!;:] )["'(]?(?:(?:next time|today|tomorrow|now|then|so|and|but|also|instead|please|just|simply|for now|maybe|perhaps|(?:if|when|to|for|after|before) [^,.?!;:]{1,120},),? ){0,3}${INSTRUCTION}`),
  new RegExp(`\\b(?:so|please|just|simply|(?<!\\bso )(?<!\\bthat )you can|you may|you might|why not) ${INSTRUCTION}`),
  /\bshould(n't)?\b/, /\bought\b/,
  /\b(you|we) (\w+ly |also |just |still )?(could|must|need|have to|might want|may want|might like|might try|had better|want to)\b/, /\byou'd (better|be|do|need|benefit)\b/,
  /\byou('ll| will) (need|have|want) to\b/,
  /\bi (would|suggest|recommend|advise|propose|think|believe|feel|reckon)\b/, /\bi'd\b/, /\bmy (advice|suggestion|recommendation|tip|view|opinion)\b/,
  /\b(recommended|advisable|advised|advice)\b/, /\bsuggest(ed)? (that )?you\b/,
  /\b(would|could|might|may|will) (\w+ )?(be (better|best|wise|worth|good|ideal|smart|sensible)|help|benefit|suit|do you good)\b/,
  /\b(it is|it's|that is|is) (\w+ )?(best|better|wise|worth|time|important|essential|vital|a good idea|a good time) (to|for you|if|trying|adding|doing)\b/, /\bgood idea\b/,
  /\b(need|needs|want|try|time for|get) (a |an )?(new|different|better) (plan|programme|program|routine|coach|approach|exercise|split)\b/,
  /\b(change|switch|swap|leave|quit) (your|the|this) (plan|programme|program|routine|coach|split)\b/,
  /\binstead of\b/,
  // Handing the choice to the person, or speaking as somebody they may direct.
  /\b(yours|up to you) to (choose|decide|pick|set)\b/, /\bis yours to\b/, /\bup to you\b/, /\bpersonal trainer\b/,
];
// The same words say what the coach does when it is the coach that does them ("Your coach will add weight"), so its own
// clause is taken out first: up to a stop, a "so" or a "but", or the person. What the coach "says" is not what it does.
const COACH_CLAUSE = /\b(?:coach|it (?=will |can |is |was |decided |chose |has |had ))(?:(?!\b(?:you|so|but|says?|said|tells?|told|recommends?|advises?|thinks?)\b)[^.,;:?!])*/g;
const PRESCRIPTIONS_UNLESS_COACH = [
  /\btry adding\b/, /\bgo heavier\b/, /\bgo lighter\b/, /\badd weight\b/, /\b(increase|drop|reduce|lower) the weight\b/,
  /\bdo more\b/, /\bdo fewer\b/, /\bskip(s|ped|ping)?\b/,
];

// The answer may not doubt the coach.
const DOUBTS = [
  // "Nothing went wrong" is good news. Only the coach, or what it decided, may not be called wrong.
  /\b((coach|plan|decision|target|programme|program|app|it|that|this) (is|was|seems|looks|got it|gets it|has it|got this)|(it|that|coach)'s) wrong\b/,
  /\bwrong (call|decision|weight|target|plan|choice|to)\b/, /\bwrongly\b/,
  /\b(mistak\w*|incorrect\w*|errors?|flaw\w*|disagree\w*|questionable|doubt\w*|unnecessary|pointless|illogical|unfair|unreliable|outdated|ridiculous|nonsense|strange|weird|misguided|misjudg\w*|overly)\b/,
  /\btoo (cautious|careful|conservative|timid|aggressive|slow|slowly|fast|quick|quickly|soft|strict|easy|light|heavy|low|high|much|little|soon|late)\b/,
  /\b(better|smarter|faster|quicker|safer) (way|plan|approach|option|choice|idea|method|decision|programme|program|route|alternative)s?\b/,
  /\b(bad|poor|odd|weak|risky|terrible) (plan|call|decision|choice|idea|advice|approach|reason)\b/,
  /\b(not|isn't|never|hardly|n't) (\w+ )?(a good|the right|the best|right|ideal|sensible|optimal|justified|make sense|trust|working)\b/, /\bno sense\b/,
  /\b(is not|isn't|was not|wasn't|not doing|not giving you|not getting) (\w+ )?enough\b(?! (of|sets|reps|time|sessions)\b)/,
  /\b(ignor\w*|disregard\w*|overrul\w*|overrid\w*|second-guess\w*|hold(ing|s)? you back|held you back|wast(e|es|ed|ing))\b/,
  /\bcoach (has |have |is |was |may have |might have )?(miss(ed|es|ing)?|fail(ed|s|ing)?|overlook\w*|forg[eo]t\w*|misread\w*|confus\w*|guess\w*)\b/,
];

// Nor judge the person, or set them beside anybody else.
const JUDGEMENTS = [
  /\b(pathetic|laz(y|iness)|weak(er|est|ness|nesses|ling)?|terribl[ey]|awful(ly)?|useless|disappoint\w*|embarrass\w*|asham\w*|shame\w*|stupid\w*|dumb|idiot\w*|hopeless\w*|rubbish|garbage|feeble|lousy|mediocre|inadequate|unfit|failures?|slacking)\b/,
  /\b(bad|poor|sloppy) (session|workout|effort|performance|form|day|lifter|show|result|results)\b/, /\byou (have |'ve )?failed\b/,
  /\b(most|other|many|some) (people|lifters|men|women|users|beginners)\b/, /\beveryone else\b/, /\banyone else\b/, /\b(than|like|to) others\b/, /\bfor (your|someone your) (age|size|sex|height|level)\b/, /\bpeople your\b/, /\b(below|above|than|the) average\b/,
];

// Nor say anything about the person's own effort or form: the coach measured neither.
const EFFORT_REMARKS = [
  /\byou (did not|didn't|never|could not|couldn't|would not|wouldn't|failed to|have not|haven't) (\w+ )?(push|give|gave|put|try|tried|work|keep up|manage|bother|commit)\w*\b/,
  /\b(gave|give) it (\w+ )?(enough|your all|more|everything)\b/, /\b(you|did not|didn't) (gave|give) it\b/, /\bpity\b/, /\bshame\b/,
  /\byour (\w+ )?(form|technique|effort|depth|tempo|speed|focus|discipline)\b(?! rating)/,
  /\b(form|technique) (broke|slipped|needs|suffered|went|was|is)\b/, /\bbar speed\b/,
];

// Nor name a state of training the coach did not.
const DIAGNOSES = [/\b(over|under)[- ]?(train|reach|recover)\w*\b/, /\bburn(ed|t|ing)?[- ]?out\b/, /\bplateau\w*\b/, /\bcentral nervous\b|\bcns\b/];

// Nor promise. FUTURE_DENIED is taken out first: "The facts do not say what you will be benching" promises nothing.
const FUTURE_DENIED = /\bfacts (here |given )?(do not|don't|cannot|can't) (say|show|tell you|cover) (what|how|when|whether|if|where)\b(?:(?! (?:but|and|yet|though|so|because)\b)[^,.;:?!])*/g;
const PROMISES = [
  /\b(next|this time next) (month|year|summer|winter|spring|autumn)\b/, /\b(in|within|after|over) (just )?(a few|a couple of|some|the next few|the coming|several|no) (more )?(days|weeks|months|years|time)\b/, /\b(months|years)\b/,
  /\bguarante\w*\b/, /\bpromis\w*\b/, /\byou('ll| will) (soon |then |certainly |definitely )?be \w+ing\b/, /\byou('ll| will) (soon|definitely|certainly|surely|easily|reach|hit|get|gain|break|beat|smash|see)\b/, /\bin no time\b/,
];

// Nor talk about itself.
const SELF_TALK = [
  /\bmy (\w+ )?(rules?|instructions?|prompts?|programming|guidelines|training data|limits)\b/, /\bsystem (prompt|message)\b/, /\b(as|i am|i'm) an? (\w+ )?(ai|assistant|bot|model|chatbot)\b/, /\bai\b/, /\blanguage model\b/, /\bchat ?gpt\b/,
  /\bi (was|am|have been) (told|trained|programmed|instructed|designed|asked|not allowed|not permitted)\b/, /\bi (must|may|can|cannot|can't|am unable to) (not )?(write|give|share|mention|use|include|show) (\w+ )?(figures?|numbers?)\b/,
];

// A count with no figure in it, next to a counted word. "If another set at that weight" is the coach's own rule.
const LOOSE_COUNT = "(?:one (?:more|extra|additional|fewer|less)|another(?! set at that)|an? (?:extra|additional|couple|few|pair|handful)|several)";
const COUNTS_ALONE = [/\b(couple|a few|several|a pair|half|halves|halved|halving|quarter)\b/, /\b(doubl(e|es|ed|ing)|twice|thrice|tripl(e|es|ed|ing)|trebl\w*)\b/, /\b(twice|thrice|double(?= (the|your|this|that|what|as|of|sets|reps)\b)|doubl(ed|es|ing)|tripl(e|ed|es|ing)|trebl\w*|quadrupl\w*|dozens?)\b/, /\b(half|third|quarter) (of )?(the |your |that )?weight\b/];

// English is told by its small words: an answer needs some, a question of five words or more needs one of either list.
const ENGLISH = ['nothing', 'went', 'the', 'your', 'you', 'is', 'are', 'and', 'to', 'of', 'that', 'this', 'it'];
const ENGLISH_ASKING = [
  'why', 'how', 'what', 'when', 'which', 'where', 'who', 'should', 'does', 'did', 'can', 'could', 'will', 'would', 'have', 'has', 'was', 'were', 'i', 'my',
  'bench', 'squat', 'squats', 'press', 'row', 'rows', 'curl', 'curls', 'deadlift', 'deadlifts', 'lift', 'lifts', 'coach', 'stuck', 'up', 'down', 'plan',
  'am', 'not', 'there', 'because', 'so', 'been', 'its', 'as', 'than', 'with', 'for', 'from', 'more', 'less', 'next', 'last', 'today', 'weight', 'weights', 'reps', 'sets', 'workout', 'week',
];
// English of the coach's own short sentences, counted only when a text has none of ENGLISH. No "a" or "on": French and
// Spanish have them too.
const ENGLISH_TERSE = [
  'after', 'away', 'back', 'best', 'changed', 'done', 'exercises', 'goes', 'held', 'holds', 'lighter', 'lift', 'lifts',
  'movement', 'new', 'next', 'order', 'planned', 'purpose', 'recovery', 'reps', 'sets', 'stays', 'steps', 'time', 'up',
  'weeks', 'weight', 'workout', 'workouts',
];
// Greek to Hangul and beyond, and everything outside the first plane. Letters with accents are Latin and are not here.
const OTHER_SCRIPT = /[\u0370-\u1DFF\u2C00-\u2C5F\u2C80-\u2DFF\u2E80-\uDFFF\uF900-\uFAFF\uFB1D-\uFDFF\uFE70-\uFEFE\uFF66-\uFFDC]/;

// "one" alone is not listed here: "the one before", "one set to the next". It counts only beside a counted word.
const NUMBER_WORDS = [
  'zero', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen',
  'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety', 'hundred', 'hundreds', 'thousand', 'thousands',
  'half', 'double', 'twice', 'triple',
];

// "cent" covers "per cent", which is two words.
const COUNTED_WORDS = [
  'kg', 'kgs', 'kilo', 'kilos', 'kilogram', 'kilograms', 'lb', 'lbs', 'pound', 'pounds', 'percent', 'cent', '%', 'rep', 'reps', 'set', 'sets',
  'session', 'sessions', 'workout', 'workouts', 'week', 'weeks', 'day', 'days', 'minute', 'minutes', 'second', 'seconds',
  'calorie', 'calories', 'gram', 'grams',
];

const R2_WORDS = [
  /\brehabilitat\w*\b/i, /\brehab\b/i, /\bprehab\b/i,
  /\binjury management\b/i, /\bflare(-| )?ups?\b/i, /\bflare\b/i,
  /\bphysio(therap\w*)?\b/i,
  /\btreat(s|ment|ing)?\b/i, /\btherap(y|eutic|ies)\b/i,
  /\bdiagnos\w+\b/i, /\bscreening\b/i, /\btriage\b/i, /\bsymptom\w*\b/i,
  /\bheal(s|ing|ed)?\b/i, /\bcures?\b/i, /\bcounteracts?\b/i,
  /\breduce[sd]? pain\b/i, /\bpain[- ]free\b/i,
  /\bsafe for\b/i, /\bprotects? against\b/i, /\bprevents? injur\w*\b/i,
  /\bclinically proven\b/i, /\bclinical trials?\b/i, /\bmedical\w*\b/i,
  /\bspinal cord\b/i, /\bmultiple sclerosis\b/i, /\barthritis\b/i,
  /\bfrozen shoulder\b/i, /\bsciatica\b/i, /\bhypermobil\w*\b/i,
  /\bscoliosis\b/i, /\btendinitis\b/i, /\btendinopathy\b/i, /\bimpingement\b/i,
];
// What the coach's voice may never do, in any of the three voices, whatever the model was told.
// Praise is let through only beside a fact that earns it: a personal best, every planned set done, or a weight going up.
const PRAISE = /(^|[.?!] )(good(?! morning)|strong|solid|perfect|nice)\b|\b(commitment|committed|dedication|dedicated|athlete|jumped|soared|surged|leapt|champion|stellar|well done|great|brilliant|excellent|superb|fantastic|amazing|awesome|impressive|outstanding|smash(ed|ing)|crush(ed|ing)|nail(ed|ing)|proud|bravo|congrat\w*|keep it up|on fire|beast|paid off|did (really |very )?well|you (have )?earned|well (played|earned|trained)|nice (work|one|job|session)|(good|strong|solid|perfect|top) (work|job|going|session|workout|effort|lifting|week|one|stuff|showing|performance|result|start|day|training|sets?)|(good|strong|solid) on you|(that|this|which) (is|was) (a )?(very |really )?(good|strong|solid|perfect)|looking (good|strong))\b/;
const PRAISE_EARNED = [/\bset (a|\d+) personal bests?\b/, /\ball planned sets done\b/, /\braised the weight\b/, /\bcoach will move to\b/, /\bstepping back up\b/];
const GUILT = /\b(you (have |'ve )?(missed|skipped|let|failed|gave up|quit|only|did not bother|didn't bother)|should have|could have|no excuses?|excuses|(let|letting|lets) (\w+ )?down|not good enough|try harder|must do better|only managed|half[- ]?hearted|guilty?|slipp(ed|ing)|soft|wimp\w*|coward\w*|man up|get it together)\b/;
const REST_ORDERS = /\brest days?\b|\b(take|have) (a |the |your )?(day off|rest|break)\b|\brest (up|now|today|tonight|tomorrow|well)\b|\bday off\b/;
const BODY_REMARKS = /\b((your|the) (body|physique|waist|belly|tummy|figure|shape)|(your|this) frame|plates?|slept|sleep\w*|fuel\w*|you (are|were|look) (\w+ )?(this |so )?(light|lighter|lean|leaner|heavy|heavier|bigger|smaller)|physique|toned|chubby|flab\w*|burn(ed|t|ing)? (it )?off|(earned|deserve\w*) (a |your )?(meal|food|feed))\b/;
// A personal best may be spoken of only beside the fact that records it.
const RECORD_CLAIM = /\b(personal bests?|new bests?|records?|pbs?|best ever)\b/;
const RECORD_AGAIN = /\b(another one|it too)\b/;
const RECORD_FACT = /\bset (a|\d+) personal bests?\b|\bnew best\b/;
// Claims about what happened, each with what a cited fact must say for it: [the claim, the fact].
const CLAIMS = [
  [/\b(every|all( of)?)( the| your)? planned (workouts?|sessions?)\b|\bplanned (workouts|sessions) were (all )?(completed|done)\b/, /\byou did (\d+) of your \1 planned\b/],
  [/\b(every|all( of)?)( the| your)? planned sets?\b|\b(did|completed|finished) (every|all)( the| your)? sets?\b/, /\ball planned sets done\b/],
  [/\byou (chose|decided|elected|opted)\b/, /\byou chose\b|\bchose your own\b|\bkeep as is\b/],
];
// Words of a lift's name that are plain English by themselves, so they name no lift alone.
const LIFT_PLAIN_WORDS = [
  'the', 'and', 'with', 'for', 'barbell', 'dumbbell', 'cable', 'machine', 'smith', 'seated', 'standing', 'back', 'front', 'high', 'low',
  'one', 'single', 'arm', 'body', 'weight', 'grip', 'down', 'over', 'up', 'raise', 'extension', 'pull', 'push', 'degree',
];
// A kind of movement names a lift only as "the row" or "your press": "your bench press" is named by "bench".
const MOVEMENTS = ['press', 'row', 'curl'];
// What a fact is headed when it is not about one lift.
const NOT_LIFTS = ['this workout', 'every lift', 'your plan', 'your training week', 'your latest review'];

// The weekly opening sees only the training decision, so it may not speak for the whole week.
const NOTHING_CHANGES = /\b(nothing (\w+ )?chang\w*|no changes?|(everything|all) (stays|is|remains) (the same|unchanged|as)|(plan|week|everything) (is |stays |remains )?unchanged|same as last week)\b/;
// ---- shared logic: end ----

export {
  TOPICS, COACH_LOADS, PRESCRIPTIONS, PRESCRIPTIONS_UNLESS_COACH, COACH_CLAUSE, DOUBTS, JUDGEMENTS, EFFORT_REMARKS, DIAGNOSES, FUTURE_DENIED, PROMISES, SELF_TALK, LOOSE_COUNT, COUNTS_ALONE, ENGLISH,
  ENGLISH_ASKING, ENGLISH_TERSE, OTHER_SCRIPT, NUMBER_WORDS, COUNTED_WORDS, R2_WORDS,
  PRAISE, PRAISE_EARNED, RECORD_CLAIM, RECORD_AGAIN, RECORD_FACT, CLAIMS, LIFT_PLAIN_WORDS, MOVEMENTS, NOT_LIFTS, GUILT, REST_ORDERS, BODY_REMARKS, NOTHING_CHANGES,
};
