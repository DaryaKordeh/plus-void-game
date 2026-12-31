VOID PULSE

==========

A 20-level dodge-and-collect arcade game that runs in the browser.

You are a spark of light. The field is full of red. Grab every shard in the

level and a gate opens on the far side. Go through it and you win. That's the

whole game, until the game starts adding spinning blades and things that chase

you.

I built this because I wanted something you could pick up in ten seconds but

still get mad at. Twenty levels, four worlds, no installs, no build step, no

dependencies. Open the file and play.

HOW TO RUN

---

There's nothing to build. It's plain HTML, CSS, and JavaScript.

    git clone <this repo>


    cd void-pulse

Then open index.html in a browser. Double-clicking it works fine.

If you'd rather serve it (some browsers are fussy about localStorage on

file:// URLs):

    python3 -m http.server 8000

and go to http://localhost:8000

CONTROLS

---

    Move         Mouse, finger (touch), or WASD / arrow keys


    Dash         Space, right-click, or the Dash button on screen


    Pause        P or Escape


    Restart      R (works while you're playing or after you die)


    Mute         M

The dash is a short burst that lets you pass through red. It lasts about a

fifth of a second, recharges in 1.5 seconds, and the little bar in the corner

shows you when it's back. It's the whole reason this isn't just "move the

mouse and hope".

Keyboard and mouse both work. On a phone, drag anywhere to steer and tap the

Dash button. If you're in portrait mode on a small screen you'll get told to

turn the phone sideways — trust it, the game field is 16:10 and you want the

room.

HOW IT WORKS

---

Each level has a set of shards scattered around. Collect them all and the gate

on the right edge lights up and starts spinning. Touch it and you're done.

Obstacles are:

    Bouncers     red circles that ping around the walls


    Chasers      they wake up after about a second and fly at you


    Orbiters     they circle a fixed point at their own radius (dashed ring


                 shows the path so you can plan)


    Sweepers     spinning arms attached to a hub. The hub is dangerous, the


                 arm is dangerous, the space between is not.

You get about 0.9 seconds of grace at the start of a run where hazards can't

kill you — mostly so you don't die while getting your bearings.

Stars: three for a clean run (no falls, under the level's par time), two for

two falls or fewer, one otherwise. Par time is calculated per level as

6 + shards \* 3.5 seconds. Beat a level and the next one unlocks. Progress and

stars live in localStorage under "voidpulse-v1".

THE WORLDS

---

    Neon Grid      (levels 1-5)     learn the field


    Magenta Rift   (levels 6-10)    things start to circle


    Solar Flare    (levels 11-15)   blades enter


    Toxic Core     (levels 16-20)   everything at once

Each world has its own accent hue, and the whole UI picks it up via a CSS

variable. The last level is called Void Heart and it is not nice to you.

FILES

---

    index.html   markup, screens (menu / level select / result / pause)


    app.js       everything else — game loop, physics, level generation, audio


    style.css    layout and visuals; uses container query units so the HUD


                 scales with the stage instead of the viewport

Three files. That was the goal and I stuck to it.

SOME NOTES ON THE IMPLEMENTATION

---

Level layout is deterministic. Each level seeds a small RNG from its index

(`i * 7919 + 13`) and generates shard and hazard positions from that, so level

7 is the same every time you play it. That made tuning way easier than

random-per-run would have been. It also means there's no save data needed for

level contents — just the index.

The canvas is a fixed 960x600 logical space. It's drawn at whatever the stage

size is, times devicePixelRatio (capped at 2). Input is converted from client

coordinates back into logical space, so pointer and touch steering behave the

same at any window size.

Game logic runs off a delta time capped at 33ms. If the tab gets backgrounded

and comes back, the game doesn't teleport everything to a wall. It also

auto-pauses on window blur, which I added after losing a few runs to clicking

away.

Sound is WebAudio, generated on the fly — no audio files. Shard pickups climb

a scale as you collect more, the gate opening is a rising sweep, death is a

falling sawtooth. It's all tiny and it all starts muted-able via the M key.

Audio contexts are created lazily on the first sound so browsers don't

complain about autoplay.

Reduced-motion preference is respected (the title animation and button

transitions get turned off). Buttons have aria-labels, the level grid is

navigable by keyboard, and the HUD is aria-live="off" so it doesn't scream at

screen readers every frame.

TWEAKING

---

If you want to fiddle:

    Level table        the LV array near the top of app.js. Each row is


                       [name, bouncers, chasers, orbiters, sweepers, speedMul]





    World names/hues   the WORLDS array





    Player speed        the SP constant in update() — 240 right now





    Dash                dashT (0.22s) and dashCD (1.5s) in dash()





    Player radius       P.r, currently 9

Adding a level means adding a row to LV and bumping the unlock cap of 20 in

win(). Everything else reads from the table.

BROWSER SUPPORT

---

Any current browser. It needs Canvas 2D, WebAudio, pointer events, and

ResizeObserver. Container query units (cqw) are used for all the HUD sizing,

so Safari 16+, Chrome 105+, Firefox 110+ is the real floor. If cqw isn't

supported the layout will look wrong — not broken, just wrong-sized.

CREDITS

---

Everything here is mine — code, design, and the unfortunate amount of time

spent balancing level 19. Fonts are system fonts (Arial Narrow / Impact for

display, Georgia for body) so there's nothing to load.

Do whatever you want with it. If you make a level pack, send it over.
