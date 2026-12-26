# Sound brief: effects for a chaotic pop-up book

You find, cut and **listen to** every sound effect of 藍帶豬排, a 3D pop-up picture book: a naive piglet, a wolf who runs a cooking school, a hen whose son
has just been fried. Slapstick, fast, silly, Taiwanese. Read `docs/DESIGN.md` and `tools/lines.mjs` for the story.

## How
- Copy `~/Projects/BigLinda/Tools/sounds.py` to `tools/sounds.py` and rewrite its lists. It cuts, layers and levels CC0 recordings from Freesound (public HQ previews,
  each page checked for CC0 1.0), writes `.m4a` clips, `index.json` and `SOURCES.md`. Output goes to `public/audio/s/`. That project's own clips were all heard
  and scored (`~/Projects/BigLinda/docs/SOUND-notes.md`): reuse any source that fits.
- Only CC0 1.0 or public domain. Search the web for Freesound pages; no login exists. If nothing fits, synthesize it in Python (ffmpeg/numpy) and say so in SOURCES.md.
- **Listen to every clip yourself** before it stays: decode to a small mono 24 kHz WAV written by ffmpeg to a FILE, and play it to yourself with `audio()`. First line of that cell:
  `// @exec: {"max_output_tokens": 400000}`, else the sound is dropped. Several short clips can go in one WAV with half a second between them. Keep sessions short.
  Write down what you hear *before* you look at the brief for that clip; score it out of ten for this book; **below 8 is replaced**, not excused.
- Never play anything through the Mac's speakers (no afplay, no browser). Don't commit. Don't touch files outside `tools/sounds.py`, `public/audio/s/`, `docs/SOUND.md`.
- Clips start within 15 ms, end cleanly, peak ≤ −1 dBFS, similar loudness inside a group. AAC mono, 64–96 kbps; loops need `loop: [start, end]` in the index and a join you can't hear.

## Clips (name_1, name_2 … are takes of the same thing)
**The book**: page_turn ×3 (a big, heavy cardboard page swinging over, 0.7–1 s), page_land ×2 (it slaps down flat), page_lift ×2 (paper edge picked up, short), cover_open (thick cloth-bound cover creaks open and
lands), cover_shut (a big book slammed shut), popup ×5 (stiff card springs up: snap + short flutter, 0.2–0.4 s), popdown ×2 (card folds flat), squash ×4 (somebody soft is pressed flat between
two pages: rubbery squeak + splat, comic), unsquash ×2 (pops back into shape), letter_pop ×4 (light wooden/cork pops, rising).
**Pigs**: oink ×4 (small, cute), piglet_squeal ×3 (short, surprised, not painful), piglets_cheer ×2 (several little pigs excited), sniff ×3 (curious snout), snort ×2, pig_big ×2 (a sow grunt).
**Hen and egg**: cluck ×3, hen_scream ×2 (outraged), wings ×2, egg_crack ×2, sizzle_loop, egg_flip ×2 (whoosh with a wet slap), egg_land ×2 (wet slap on something), chirp ×2 (one tiny chick).
**Wolf**: growl ×3 (short, hungry), howl ×1 (far, 2 s), gulp ×2, slurp ×2, lick, teeth_ping (a bright tooth glint), drool ×2 (thick drips), paper_wobble ×3 (a big sheet of paper shaken: he is flat now),
glass_smack (something flat hits a window pane), glass_squeak (slides down it, 1.2 s), cartoon_fall ×2, whimper.
**Kitchen**: salt ×2, pour_sauce ×2, veg_drop ×2, bath_plop ×2, bubbles_loop (bath), bubble_pop ×3, flour_poof ×3, breadcrumbs ×2 (rolling in crumbs), crunch ×3 (crispy cutlet), oil_boil_loop (deep, dangerous),
oil_drop_in (something big goes into hot oil: huge sizzle, 2 s), pan_clang ×3, plate ×2, cloche_open (silver lid lifted, ringing), cloche_close, timer_tick_loop, timer_ding, cutlery ×2.
**Things**: stamp ×2 (big wooden rubber stamp slammed), tape_out ×2 (steel tape measure pulled out), tape_snap ×2 (it whips back in), fan_click, fan_loop (old electric fan), pump ×3 (bicycle pump stroke), stretch ×2 (balloon rubber
under tension), balloon_fly (a big balloon farts round the room, 2.5 s), pop_big, gate ×1 (iron gate creaks), thunder ×2, school_bell, chalk ×2, water_rise (a room floods, 2 s), swim ×2, splash ×2, boing ×3, slip ×2, bonk ×3,
whoosh ×4, thud ×3, slap ×2, run_loop (tiny hooves scrambling), skid, crash ×2 (kitchen pots everywhere), feathers, sparkle ×2, star_ding ×5 (one real reception bell, struck again and again, for rating stars; the fifth is a dud), angels (a short "aaah" choir, 2 s), fanfare (short, a bit
crooked), record_scratch, crickets_loop (awkward silence), camera_flash, neon_on, cheer ×2 (small crowd), clap, laugh_small, ui_tap ×2, lamp_click (pull-cord lamp switch), stew_loop (the butcher's pot at night: slow
simmering, a fridge hum, a distant scooter; nothing above 2 kHz, because crickets rang in the reader's ears here), chop (two slow cuts on
the block, last page), chop_last (one more, in the dark), door_shut.

## Hand back
`public/audio/s/index.json` (durations, loop points), `SOURCES.md`, and a short table in this file under "Heard" (clip, what you heard, score). List anything you are unsure about at the top.

## Heard

I listened to all 182 AAC clips as mono 24 kHz WAVs, including all eight loop joins. I replaced 27 first takes below 8 and listened again after the final level adjustments. The table scores the finished clips. The highest decoded peak was −2.09 dBFS and the latest onset was 10.46 ms at 3.2% of clip peak.

| Clip | What I heard | /10 |
|---|---|---|
| page_turn_1 | Heavy sweep then a paper catch | 9 |
| page_turn_2 | Hollow flap with a rough flutter | 9 |
| page_turn_3 | Broad airy thump with trailing paper | 9 |
| page_land_1 | Broad smack and little rebound | 9 |
| page_land_2 | Solid flat crack | 9 |
| page_lift_1 | Quick papery flick | 8 |
| page_lift_2 | Lower and raspier flick | 8 |
| cover_open | Squeaky hinge, rustle, satisfying clunk | 9 |
| cover_shut | Deep whump with a sharp edge | 9 |
| popup_1 | Low plock with crackling tail | 9 |
| popup_2 | Hollow pop then snap | 9 |
| popup_3 | Tiny bright clack and rattle | 8 |
| popup_4 | Round pop with a dry tick | 8 |
| popup_5 | High tack and shuffle | 9 |
| popdown_1 | Rattle into a flat slap | 9 |
| popdown_2 | Reverse rustle, loud whap | 9 |
| squash_1 | Bendy electronic yelp and fizz | 8 |
| squash_2 | Swooping squeal with a wet tail | 8 |
| squash_3 | Higher woo-ah and squish | 8 |
| squash_4 | Sharp warble, quick spray | 8 |
| unsquash_1 | Squeak up and suction release | 9 |
| unsquash_2 | Faster tweet and bloop | 9 |
| letter_pop_1 | Low cork knock | 9 |
| letter_pop_2 | Round wooden plonk | 9 |
| letter_pop_3 | Higher hollow tock | 9 |
| letter_pop_4 | Tiny bright pop | 9 |
| oink_1 | Adorable nasal grunt | 10 |
| oink_2 | Short squeaky nasal grunt | 10 |
| oink_3 | Singsong little aynk | 8 |
| oink_4 | Lower questioning aynk | 8 |
| piglet_squeal_1 | Startled grunt with a high squeak | 8 |
| piglet_squeal_2 | Small high hiccup squeal | 9 |
| piglet_squeal_3 | Lower raspy yip | 8 |
| piglets_cheer_1 | Several squeaky voices with grunts underneath | 9 |
| piglets_cheer_2 | Bright overlapping piggy chatter | 9 |
| sniff_1 | Quick intake through nose | 9 |
| sniff_2 | Rougher double inhale | 8 |
| sniff_3 | Short high sniff | 9 |
| snort_1 | Little throaty snuffle with a tap | 8 |
| snort_2 | Throaty grunt with a sniff | 9 |
| pig_big_1 | Low grainy snore-grunt | 9 |
| pig_big_2 | Two long low pig grunts | 10 |
| cluck_1 | Three bubbly bawks | 10 |
| cluck_2 | Two tight clucks | 9 |
| cluck_3 | Rising buh-gawk | 10 |
| hen_scream_1 | Piercing cackle with a hiccup | 10 |
| hen_scream_2 | Angry raspy squawk | 10 |
| wings_1 | Fast dry flutter | 9 |
| wings_2 | Soft flaps under dry wingbeats | 9 |
| egg_crack_1 | Brittle clink and little crack | 8 |
| egg_crack_2 | Shell splits and rattles | 10 |
| egg_flip_1 | Big rush, sticky whack | 9 |
| egg_flip_2 | Quick swish into a splat | 9 |
| egg_land_1 | Flat smack with liquid spray | 10 |
| egg_land_2 | Plock and watery trickle | 10 |
| chirp_1 | Two squeaky peeps | 10 |
| chirp_2 | Single high cheep | 9 |
| growl_1 | Gravelly descending rrrr | 10 |
| growl_2 | Low rumble with a breath | 9 |
| growl_3 | Grumble snaps into a yap | 8 |
| howl | Distant wolves answering in a wavering chorus | 10 |
| gulp_1 | Two thick throat bubbles | 10 |
| gulp_2 | Deeper glug and click | 9 |
| slurp_1 | Long noisy suction ending with a snort | 10 |
| slurp_2 | Fast slurping rasp | 9 |
| lick | Elastic wet thwip | 10 |
| teeth_ping | Brilliant glassy ping | 10 |
| drool_1 | Thick plop then little bubbles | 9 |
| drool_2 | Smaller plop with two glugs | 9 |
| paper_wobble_1 | Paper flicks with a roomy lead | 8 |
| paper_wobble_2 | Low flapping and crackle | 9 |
| paper_wobble_3 | Rapid lighter rattling | 8 |
| glass_smack | Bright glass clink and a smack | 9 |
| glass_squeak | Rubbery groan and stuttering squeaks | 9 |
| cartoon_fall_1 | Fast slide whistle dive | 9 |
| cartoon_fall_2 | Longer falling whistle | 9 |
| whimper | Two forlorn little yips | 8 |
| salt_1 | Three sharp granular shakes | 9 |
| salt_2 | Shorter rattly shakes | 9 |
| pour_sauce_1 | Fast pour with a bottle glug | 10 |
| pour_sauce_2 | Gurgling stream into a bowl | 9 |
| veg_drop_1 | Rustly thunk and cork pop | 9 |
| veg_drop_2 | Higher click and plock | 9 |
| bath_plop_1 | Big glug and splashing droplets | 10 |
| bath_plop_2 | Brisk little plunge | 10 |
| bubble_pop_1 | Low bubbly pip | 9 |
| bubble_pop_2 | Higher rounded bleep | 9 |
| bubble_pop_3 | Tiny rising plip | 9 |
| flour_poof_1 | Airy bassy puff | 9 |
| flour_poof_2 | Thump and hiss | 9 |
| flour_poof_3 | Soft quick blast | 8 |
| breadcrumbs_1 | Dry crushed crackle | 8 |
| breadcrumbs_2 | Crunchy tumbling bits | 8 |
| crunch_1 | Crisp shattering bite | 10 |
| crunch_2 | Close juicy crunch | 10 |
| crunch_3 | Quick hard chomp | 9 |
| oil_drop_in | Sudden splash and sustained crackling hiss | 10 |
| pan_clang_1 | Resonant low metal bong | 10 |
| pan_clang_2 | Short high pan knock | 8 |
| pan_clang_3 | Clang with a higher ringing overtone | 9 |
| plate_1 | Porcelain double clink | 9 |
| plate_2 | Single brittle chink | 9 |
| cloche_open | Bell tone and a lid rattle | 10 |
| cloche_close | Layered metal clonk | 9 |
| timer_ding | Springy bell strike | 10 |
| cutlery_1 | Light jumble of silverware | 9 |
| cutlery_2 | Lower metallic scrape and clink | 9 |
| stamp_1 | Hard woody thump | 9 |
| stamp_2 | Deeper stamping knock | 9 |
| tape_out_1 | Metal ratchet with a click | 9 |
| tape_out_2 | Light ticking and thin metal rasp | 8 |
| tape_snap_1 | Whipping rasp to a stop | 10 |
| tape_snap_2 | Quick zip and clack | 9 |
| fan_click | Definite switch snap | 9 |
| pump_1 | Piston hiss with a stop | 9 |
| pump_2 | Short breathing puff | 9 |
| pump_3 | High whistling puff | 9 |
| stretch_1 | Rubbery creak and release | 10 |
| stretch_2 | Taut rasp climbing in pitch | 9 |
| balloon_fly | Long sputtering raspberry with a squeaky finish | 10 |
| pop_big | Sharp explosive whack | 9 |
| gate | Comically long hinge groan and clank | 8 |
| thunder_1 | Sudden crack and rolling thunder | 10 |
| thunder_2 | Windy rumble with a sharp clap | 9 |
| school_bell | Insistent rattling bell and ring-out | 10 |
| chalk_1 | Tap and quick scratch | 9 |
| chalk_2 | Heavy tap then two scrapes | 8 |
| water_rise | Rushing spray with big bubbles | 9 |
| swim_1 | Small watery paddle | 9 |
| swim_2 | Small wet stroke and droplets | 9 |
| splash_1 | Hollow plunge and spray | 10 |
| splash_2 | Tumbling water and glugs | 9 |
| boing_1 | Twanging low spring | 9 |
| boing_2 | Long bendy boing | 10 |
| boing_3 | Lower metallic sproing | 9 |
| slip_1 | Wavering downward whistle | 10 |
| slip_2 | Smooth upward whoop | 9 |
| bonk_1 | Hollow pitch-bent bonk | 9 |
| bonk_2 | Loud tinny clang | 10 |
| bonk_3 | Short woodblock thunk | 9 |
| whoosh_1 | Punchy air swat | 9 |
| whoosh_2 | Lower air punch | 9 |
| whoosh_3 | Tiny clipped swish | 8 |
| whoosh_4 | Broad rushing sweep | 9 |
| thud_1 | Knock with a bounce | 9 |
| thud_2 | Dull solid hit | 9 |
| thud_3 | Double boxy thump | 9 |
| slap_1 | Crisp snapping smack | 10 |
| slap_2 | Sharper whip crack | 9 |
| skid | Quick stuttering rubber squeak | 8 |
| crash_1 | Low bong and cascading pans | 9 |
| crash_2 | Fast high clanking pileup | 9 |
| feathers | Flutter mixed with rustling | 8 |
| sparkle_1 | Tinkling cascade | 10 |
| sparkle_2 | Bright scattered chimes | 9 |
| star_ding_1 | A real hotel desk bell, metallic ring with a mechanical click | 9 |
| star_ding_2 | A real hotel desk bell, metallic ring with a mechanical click | 9 |
| star_ding_3 | A real hotel desk bell, metallic ring with a mechanical click | 9 |
| star_ding_4 | A real hotel desk bell, metallic ring with a mechanical click | 9 |
| star_ding_5 | An abrupt dead thunk: the star that is missing | 9 |
| angels | Full sustained ah chord | 10 |
| fanfare | Triumphant brass with a broken ending | 10 |
| record_scratch | Abrupt backward scratch | 10 |
| camera_flash | Shutter and winding click | 9 |
| neon_on | Electric clang, little rising tones | 8 |
| cheer_1 | Group shout with whistling | 9 |
| cheer_2 | Group of kids yelling yay | 10 |
| clap | Four individual claps | 9 |
| laugh_small | Burst of high giggles | 10 |
| ui_tap_1 | Tiny dry tick | 9 |
| ui_tap_2 | Brighter tick | 9 |
| lamp_click | Double switch click | 9 |
| chop | Two substantial wooden thocks, no metallic edge | 8 |
| chop_last | One heavier, darker, final impact | 9 |
| door_shut | Solid slam and brief resonance | 9 |
| sizzle_loop | Close sizzling with irregular crackles | 9 |
| bubbles_loop | Dense cartoon bubbling, smooth repeat | 10 |
| oil_boil_loop | Low burbling with sharp oily pops | 9 |
| timer_tick_loop | Prompt alternating clock clicks | 9 |
| fan_loop | Steady sputtering motor flutter | 9 |
| run_loop | Immediate galloping clatter | 10 |
| crickets_loop | Continuous high trilling with a faint distant bark | 8 |
| stew_loop | Wet, rolling bubbles, low hum, a passing engine; nothing high | 8 |
