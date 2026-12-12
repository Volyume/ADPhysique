/**
 * The one sentence that says where a live food lookup goes (LOC-865 F-258, LOC-1024 p10).
 * lib/food/sources/liveOff.js and usda.js send the typed words or the barcode and a fixed app
 * name, nothing that names the person (no user id, no account), and only when the food is not
 * already on the phone. Said under a typed search's results and on the barcode scanner, the two
 * places the words or the number leave the phone, and pinned there by
 * FoodSearchScreen.f258f260.guard.test.js against the two source files.
 */
export const LOOKUP_DISCLOSURE = 'Foods not already on this phone are looked up online at Open Food Facts in France, then USDA FoodData Central in the United States. The words or barcode you search are sent. Your name and account are not.';
