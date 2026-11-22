console.clear();
debugger
const packs = game.packs.contents.filter(f=> f.metadata.type === "Item");
const wanted = Array();
for (const pack of packs) {
    const srcs = pack.index.contents;
    //  Look for any feat with a completely missing source
    const fltrd = srcs.filter(f=> !foundry.utils.isEmpty(f.system)
        && foundry.utils.isEmpty(f.system.sources));
    if (!fltrd.length) continue;
    for (const flt of fltrd) {
        wanted.push(flt); 
    }
}
if (wanted.length) {
    console.info(wanted);
    // When run on 2026-11-20, there were 8434 "items" missing `.sources()`
}