// Keep each workspace's original default and populate all menus from the same catalog.
for (const id of ["source-game", "target", "artist-game", "artist-filter-game", "rx-game", "nd-game", "nb-game"]) {
  const select = document.getElementById(id);
  const initial = select.value;
  const special = [...select.options].filter(o => ["all", "other"].includes(o.value));
  select.replaceChildren(...special.filter(o => o.value === "all"));
  for (const nes of [false, true]) {
    if (id === "nd-game" && !nes) continue;
    const group = document.createElement("optgroup");
    group.label = nes ? "NES" : "SNES";
    for (const game of ForgeCross.ids) {
      const profile = ForgeCross.profiles[game];
      if (profile.nes === nes) group.append(new Option(profile.name, game));
    }
    select.append(group);
  }
  select.append(...special.filter(o => o.value === "other"));
  select.value = initial;
}
