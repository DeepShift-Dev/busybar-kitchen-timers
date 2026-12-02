// Made by tools/make_art.py from tools/pictures.py: do not edit by hand.
// The foods in grey for the back display (XPM2 text for xpmbitmap elements), and the signs beside the front's
// big digits as rows of '#': Start/Pause after the BUSY Bar's real button, and the pause bars.

export const PICTURES = ["pasta", "eggs", "rice", "tea", "oven", "pizza", "potatoes", "veg", "roast", "bread", "cookies", "soup", "sauce", "fish", "timer"] as const;

export type Picture = (typeof PICTURES)[number];

export const BACK_PICTURES: Record<Picture, string> = {
  pasta: "! XPM2\n14 14 5 1\n. c none\nb c #7A7A7A\nc c #A4A4A4\nd c #CECECE\ne c #F8F8F8\n..............\n..............\n..............\n..............\n....c.e..d....\n...c..e.d..e..\ndddddddddddddd\n.bcccccccccdd.\nbbccccccccccdd\n.bccccccccccd.\n.bccccccccccd.\n.bbcccccccccc.\n..bbbbbbbbbb..\n..............",
  eggs: "! XPM2\n14 14 5 1\n. c none\nb c #7A7A7A\nc c #A4A4A4\nd c #CECECE\ne c #F8F8F8\n..............\n..............\n..............\n.....eeee.....\n....eeeeee....\n....ceeeee....\n....ceeeee....\n....cceeee....\n..bccccccccd..\n...bccccccd...\n....bccccd....\n.....bccd.....\n....bbbcdd....\n..............",
  rice: "! XPM2\n14 14 5 1\n. c none\nb c #7A7A7A\nc c #A4A4A4\nd c #CECECE\ne c #F8F8F8\n..............\n..............\n..............\n..............\n.....dbee.....\n...ddedeee....\n..bddddedee...\nccccccccccccdd\n.bcccccccccdd.\n..bccccccccd..\n...bbcccccc...\n.....bccd.....\n....bbbcdd....\n..............",
  tea: "! XPM2\n14 14 5 1\n. c none\nb c #7A7A7A\nc c #A4A4A4\nd c #CECECE\ne c #F8F8F8\n..............\n..............\n..............\n..............\n..............\n.ceeeeeeeee...\n.cbcccccccce..\n.cbddddddddeee\ndebdddddddde.e\ncdbdddddddde.e\n..bbdddddddeee\n..bbdddddde...\n...bbbbbbb....\n..............",
  oven: "! XPM2\n14 14 6 1\n. c none\na c #505050\nb c #7A7A7A\nc c #A4A4A4\nd c #CECECE\ne c #F8F8F8\n..............\n..............\n..............\nbdddddddddddde\nbdadadaddeedde\nbbbbbbbbbbbbde\nbdaaaaaaaaaade\nbdacccccccdade\nbdacccdddddade\nbdaaaaaaaaaade\nbbddddddddddde\nbbbbbbbbbbbbbd\n.b..........d.\n..............",
  pizza: "! XPM2\n14 14 5 1\n. c none\nb c #7A7A7A\nc c #A4A4A4\nd c #CECECE\ne c #F8F8F8\n..............\n..............\n..............\ncccccccccccddd\nbeebceeeebcee.\n.deeeebceeee..\n..debceeeee...\n...ddeebce....\n....ddeeee....\n.....ddee.....\n......de......\n..............\n..............\n..............",
  potatoes: "! XPM2\n14 14 4 1\n. c none\nb c #7A7A7A\nc c #A4A4A4\nd c #CECECE\n..............\n..............\n..............\n..............\n.....cdddd....\n...ccddddbdd..\n..bcccddddddd.\n.bbccbcccdddd.\n.bbcccccccddd.\n.bbbccccbccd..\n..bbbbcccccc..\n....bbbbbb....\n..............\n..............",
  veg: "! XPM2\n14 14 4 1\n. c none\nb c #7A7A7A\nc c #A4A4A4\nd c #CECECE\n..............\n..............\n..............\n....cdd.cdd...\n...bccdcccdd..\n..bbccccdcddd.\n..bbbccccccdd.\n...bbbbccccc..\n.....bdcd.....\n......cdc.....\n......cdd.....\n.....bcdc.....\n..............\n..............",
  roast: "! XPM2\n14 14 5 1\n. c none\nb c #7A7A7A\nc c #A4A4A4\nd c #CECECE\ne c #F8F8F8\n..............\n..............\n..............\n.......cccd...\n......ccdddd..\n.....bcccdddd.\n.....bcccccdd.\n.....bbccccdd.\n......bbbccc..\n.....eebbb....\n....ee........\n...eee........\n..cee.........\n..............",
  bread: "! XPM2\n14 14 4 1\n. c none\nb c #7A7A7A\nc c #A4A4A4\nd c #CECECE\n..............\n..............\n..............\n..............\n...cdddddddd..\n.ccdbddbddbdd.\nbcccbccbccbddd\nbcccccccccccdd\nbbcccccccccccd\nbbbccccccccccd\n.bbbbbbbbbbbc.\n..............\n..............\n..............",
  cookies: "! XPM2\n14 14 5 1\n. c none\na c #505050\nb c #7A7A7A\nc c #A4A4A4\nd c #CECECE\n..............\n..............\n..............\n.....cdddd....\n...ccdaddddd..\n..ccccdddaddd.\n..cacccdddddd.\n.bccccacdddddd\n.bbccccccaddd.\n..bbcaccccdd..\n..bbbbccccc...\n....bbbbb.....\n..............\n..............",
  soup: "! XPM2\n14 14 5 1\n. c none\nb c #7A7A7A\nc c #A4A4A4\nd c #CECECE\ne c #F8F8F8\n..............\n..............\n..............\n..............\n...........de.\n..........de..\ncccccccddedddd\n.bcccccccccdd.\nbbccccccccccdd\n.bccccccccccd.\n..bccccccccd..\n...bbcccccc...\n.....bbcd.....\n..............",
  sauce: "! XPM2\n14 14 5 1\n. c none\nb c #7A7A7A\nc c #A4A4A4\nd c #CECECE\ne c #F8F8F8\n..............\n..............\n..............\n..............\n...........cd.\n.....cd...cd..\n...bcccccccdd.\nddddbdddddddee\nbbbbdcddddddee\n....bbddddddde\n....bdddddddde\n....bbddddddde\n.....bbbbbbdd.\n..............",
  fish: "! XPM2\n14 14 5 1\n. c none\na c #505050\nb c #7A7A7A\nc c #A4A4A4\ne c #F8F8F8\n..............\n..............\n..............\n..............\n......ce......\n.....ccee.....\nb...cccccee...\nbb.cccccccee..\nbbccccccccaee.\nbbbcccccccccee\nbb.bcccccccce.\nb...bbcccccc..\n.....bbb......\n..............",
  timer: "! XPM2\n14 14 6 1\n. c none\na c #505050\nb c #7A7A7A\nc c #A4A4A4\nd c #CECECE\ne c #F8F8F8\n..............\n..............\n.....bcdd.....\n......cd......\n...deeeeeee...\n..deeeeeeeee..\n.bdeeeeaeeeee.\n.bdeeeeaeeeee.\n.bdeeeeaaaeee.\n.bddeeeeeeeee.\n.bbddeeeeeeed.\n..bbdddddddd..\n...bbbbbbbb...\n..............",
};

export const GLYPHS = {
  start7: [".#####.", "#######", "#######"],
  pause: ["#.#", "#.#", "#.#", "#.#", "#.#"],
} as const;
