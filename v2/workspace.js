(function workspace(){
"use strict";
const $=id=>document.getElementById(id), modes=["quick","artist","extract","editor","explorer","chars"].filter(m=>$("workspace-"+m)&&$("mode-"+m)), key="sprite-forge-v2-workspace";
const tips={
 quick:"Convert a single sprite SNES ⇄ NES, paste it into an .nes or .chr file, or round-trip a tile sheet through Aseprite.",
 artist:"Import originals, browse the collection and open a sprite in the editor. Nothing here edits a ROM.",
 extract:"Choose the extraction or import tool you need. ROM replacement is optional; the original file is never overwritten.",
 explorer:"Browse ROM and graphics dump tiles, assemble sprites, and export frames without writing to the ROM.",
 editor:"Convert and edit the current sprite, then save a draft or export. Artwork masters and source ROMs remain unchanged.",
 chars:"Super Metroid’s Samus, pose by pose, from your own ROM: the game’s own or any sprite. Export sheets, strips or Aseprite files."
};
let current="artist";
function show(mode,{scroll=true,remember=true}={}){
 if(!modes.includes(mode))return false;
 for(const name of modes){
   $("workspace-"+name).hidden=name!==mode;
   $("mode-"+name).setAttribute("aria-pressed",String(name===mode));
 }
 const settings=$("project-settings");
 settings.hidden=mode==="artist"||mode==="quick"||mode==="explorer"||mode==="chars";
 // Basic extraction does not need project settings; advanced import opens
 // them below. Keep the current sprite and all tool input state on switches.
 if(mode==="editor")settings.open=true;
 else if(mode==="extract"&&current!==mode)settings.open=false;
 current=mode;$("workspace-tip").textContent=tips[mode];try{document.body.dataset.workspace=mode;window.dispatchEvent(new CustomEvent("forge-workspace",{detail:mode}))}catch(e){}
 if(remember)try{localStorage.setItem(key,mode)}catch(e){}
 if(scroll)$("workspace-top").scrollIntoView({behavior:"auto",block:"start"});
 return true;
}
function open(sectionId,mode,scroll=true){
 if(!show(mode,{scroll:false}))return false;
 const section=$(sectionId);if(!section)return false;
 section.open=true;
 if(scroll)section.scrollIntoView({behavior:"auto",block:"start"});
 return true;
}
for(const mode of modes)$("mode-"+mode).addEventListener("click",()=>show(mode));
for(const id of ["raw-import-section","capture-import-section","image-import-section"])$(id).addEventListener("toggle",()=>{
 if(current==="extract"&&$(id).open)$("project-settings").open=true;
});
$("editor-back-artist").addEventListener("click",()=>show("artist"));
$("editor-back-extract").addEventListener("click",()=>show("extract"));
let initial="artist";try{const saved=localStorage.getItem(key);if(modes.includes(saved))initial=saved}catch(e){}
window.ForgeWorkspace=Object.freeze({show,open,get current(){return current}});
show(initial,{scroll:false,remember:false});
})();

