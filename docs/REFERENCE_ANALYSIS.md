# STAYIQ — Reference Video Analysis

All five reference clips were studied (7 seconds each) by sampling 8 frames per clip, about one every 0.9 s. That shows composition, camera path and UI states, but not sub-second easing or exact timings — those are estimates and were tuned by eye during build.

Rule for everything here: we copy **interaction principles**, never names, logos, imagery or copy. HarborLux, Krung Travel, AERIS, Basalt and Halden Peaks are their brands, not ours. No frame from these videos goes into the product.

---

## 01 · HarborLux hero (720×406, 30 fps)

**What happens**
1. Opens on a top-down shot of a lit rooftop pool, framed by two dark door panels (like a lift or doors opening).
2. Camera tilts and pulls back. The pool rotates into a three-quarter aerial view with the city behind it.
3. Cut / morph to a wide night skyline over water. Neon reflections. Purple storm clouds.
4. Headline fades in as a ghost (low opacity), then snaps to full white: small kicker "Claim Your" above a giant word "Summit".
5. A silhouette of a man in a coat walks into frame and stops at a glass railing. He stands **in front of** the headline — the text sits between sky and person. That depth layering is the key trick.
6. Floating pill navigation in the top centre. Wordmark left. Language + a pink "Enquire" pill right.

**Principles to keep**
- Doors-open intro → a reveal, not a fade.
- Three depth layers: background plate → giant type → foreground subject.
- Type appears in two steps (ghost → solid).
- Nav is a glass pill floating over the image, not a bar.

**STAYIQ translation (Home hero)**
- Intro: two dark "elevator door" panels slide apart to reveal the scene.
- Scene: original night rooftop of THE AURELIA GRAND. Built as a layered scene: sky plate, skyline plate, giant serif headline "INTELLIGENCE BEHIND EVERY STAY.", then a foreground plate (railing + silhouette) with alpha.
- Subtle camera drift on mouse/scroll (parallax, max ~12 px per layer).
- Floating glass nav pill. CTA pill in champagne gold instead of pink.
- Reduced motion: no door animation, static layered frame.

---

## 02 · Bangkok travel hero (720×406, 30 fps)

**What happens**
1. Warm sunset city, clouds rolling over the bottom of the frame.
2. Huge metallic uppercase headline types/wipes in letter by letter ("WELCOME TO …").
3. Right side: a vertical stack of **circular image bubbles**. The large one is the active scene. Clicking a small bubble swaps it to large and the whole background crossfades through clouds to a new scene, with a new headline ("FIND PLACE TO STAY", "EXPLORE …").
4. A thin vertical rule + small caption ("Places to stay") appears beside the active bubble.
5. Floating white search bar: Location · Check in · Check out · Visitors · go button.
6. Scroll: clouds wipe up, the hero slides away, and a row of 4 hotel cards ("Recommended Places to Stay") rises into place. Each card has a price chip and a heart.
7. Clicking a card expands it into a detail view (shared-element style: the card image grows to the centre, others fade).

**Principles to keep**
- Clouds as a transition mask between scenes.
- Circular selectors as scene switchers.
- Search bar floats across the seam between hero and content.
- Card → detail shared-element transition.

**STAYIQ translation (Guest "Discover" page)**
- Scenes are hotel zones: Arrival, Rooftop Pool, Spa, Dining, Suites.
- Circular selectors switch zones. A soft mist mask (CSS/canvas) wipes between them.
- The floating bar becomes the guest's **stay bar**: Room · Check-in · Check-out · Guests · "Ask Concierge".
- Card row = restaurants, spa treatments and amenities pulled from `hotel_amenities` / `hotel_services`.
- Card click → shared-element detail with real hours, location, and "Book / Request" actions.

---

## 03 · Infinity zoom (720×406, 30 fps)

**What happens**
1. Starts on a rooftop terrace with an infinity pool and an open glass pavilion.
2. The camera continuously pushes forward through the opening — pool → living room → dining room → corridor → bronze doors → gallery → library. It never cuts. Each room is framed inside the previous one's doorway.
3. Fixed overlays: big sans headline bottom-left ("Fall Into the Sky"), a "next room" thumbnail card bottom-right that updates (Infinity Pool → Dining Room → Bronze Doors → The Gallery → Library Door), and a small altitude counter (233 m → 212 m) that ticks down.
4. A thin progress rail on the right edge.

**Principles to keep**
- Scroll-driven, nested-frame zoom. Each image's centre doorway is the next image.
- UI stays still while the world moves. That keeps it readable.
- A "next destination" card tells you where scrolling will take you.
- A live number tied to depth.

**STAYIQ translation (Guest "Journey" / spatial navigation)**
- Scroll path: Arrival Drive → Lobby → Lift Lobby → Corridor (Floor 4) → Your Suite. Built from 5 images where each one's doorway lines up with the next.
- Implementation: stacked full-screen layers. Scroll drives `scale` (1 → ~6) and opacity of the current layer, with the next layer scaling from ~0.17 → 1. GSAP ScrollTrigger, pinned section.
- The "altitude" counter becomes **floor number** (G → 4) plus the room number.
- "Next" card shows the next zone with its live status from the DB (e.g. "Spa · open until 21:00").
- Mobile / reduced motion: a simple vertical list of zones with crossfades.

---

## 04 · AR diorama (1440×810, 60 fps)

**What happens**
1. Dark app shell: brand top-left, search pill (place · dates · guests · red go button), bell + user chip top-right, slim icon rail on the left.
2. Centre: a small 3D terrain block (river, volcano, grass) sitting on a table, seen at an angle. Price markers float above locations.
3. Hovering/clicking a marker pops a floating info card (photo, name, rating, price) that is anchored in 3D space and tilts with the model.
4. Clicking the card "falls into" it: the card scales up to fill the view as a full interior photo, with a small info panel. "Close view" pill to return.
5. Another state: a flat dark topographic map with markers and a bottom carousel of cards. Selecting a card highlights its marker. "Show AR view" toggles back to the 3D diorama.

**Principles to keep**
- Miniature model with markers → card → full immersion → back. Three zoom levels, one consistent "Close view" exit.
- 3D view and flat map view of the same data, toggleable.
- Card and marker are linked both ways.

**STAYIQ translation (Interactive 3D hotel map — signature feature)**
- The diorama becomes a stylised isometric model of THE AURELIA GRAND on a dark plinth.
- Markers = locations (`rooms`, amenities, service areas). Guests see facilities. Staff see **request markers** coloured by status/priority (amber pending, red urgent, blue info, green done).
- Marker click → floating Drei `<Html>` card anchored to the location: name, hours, live request count, actions.
- "Enter" → camera dolly into the floor (see 05) or a photo view of the space.
- Toggle "3D / Plan": plan view is an SVG floor plan with the same markers. This is also the **no-WebGL fallback**.

---

## 05 · Alpine tower (1440×810, 60 fps)

**What happens**
1. Full-screen tower at dusk. Serif headline top-left ("LIVE ABOVE THE PINES."). Right edge: a vertical **altitude rail** with floor ticks (01, 02) and a knob.
2. Scrolling dollies the camera up/in. At the ground level it shows the arrival canopy with small floating labels ("Private Arrival", "24/7 Ski Valet").
3. It pushes inside to the lobby (labels: "Fireside Bar", "Concierge", "Residents Lounge").
4. It jumps up the building: Level 36 → Level 43. The facade **cuts away** to show the residence inside the glass. Bottom-left shows a big "LEVEL 43" readout. A small timeline (golden hour → sunset) changes lighting.
5. Top: Level 48 rooftop pool with a translucent ghost of the tower overlaid, then back out to the full tower with "WAKE ABOVE THE CLOUDS." and CTAs.

**Principles to keep**
- The vertical rail **is** the navigation. Floor = scroll position.
- Cutaway: you see the room through the facade instead of jumping to a new page.
- Small floating hotspot labels on each level.
- Big level readout in the corner.

**STAYIQ translation (Floor explorer inside the 3D map)**
- Right-side floor rail: G, 1 (Dining), 2 (Spa & Fitness), 3 (Conference), 4–6 (Rooms), R (Rooftop Pool).
- Selecting a floor: floors above lift up and fade (exploded/cutaway view), camera eases to the selected floor, room tiles and hotspots appear.
- Big "FLOOR 04" readout bottom-left, serif.
- Floor data comes from `floors` + `rooms` tables, so new floors = new rows, no code change.

---

## Cross-cutting takeaways

| Pattern | Seen in | Where in STAYIQ |
|---|---|---|
| Floating glass pill nav | 01, 02, 04 | Marketing site + guest app |
| Giant editorial type layered between image planes | 01, 02, 05 | Home hero, Discover |
| Circular scene selectors + mist wipe | 02 | Discover |
| Nested-doorway scroll zoom | 03 | Guest Journey |
| Marker → anchored card → immersion → "Close view" | 04 | 3D map |
| Vertical floor rail + cutaway | 05 | 3D map floor explorer |
| Still UI over a moving world | 03, 05 | Everywhere we animate |

**Asset note.** The videos use photoreal AI renders. We need our own. Plan: (a) the 3D map is fully procedural (no assets needed); (b) hero/zone imagery from licensed stock (Unsplash/Pexels licence) or original renders, stored in Supabase Storage / `public/` as AVIF+WebP. Until then the hero runs on a procedural WebGL night skyline so the build never depends on missing images.
