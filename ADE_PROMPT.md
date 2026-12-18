# ADE Prompt — 3D Lanyard & Die-Cut ID Card Component

```text
Build a reusable, true-3D interactive Lanyard & Die-Cut ID Card component using Three.js (r128–r170+ compatible, zero GSAP dependency) that mounts into any responsive container via ResizeObserver with full WebGL cleanup on destroy.

### HARD CONSTRAINTS
1. **100% Transparent Background ONLY (No BG)**:
   - Do NOT add any background color, radial gradient, backdrop, wall, or floor to the canvas, scene, or component wrapper.
   - Configure:
     - `new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true })`
     - `renderer.setClearColor(0x000000, 0)`
     - `scene.background = null`
     - `canvas.style.background = 'transparent'`
2. **True 3D WebGL Geometry (NOT a flat 2D card)**:
   - Use PerspectiveCamera (FOV 35, near 0.1, far 60), AmbientLight (0xffffff, 0.65), warm key DirectionalLight (0xfff6ea, 0.58 at [-2, 3, 5]), and gold rim DirectionalLight (0xd5aa65, 0.28 at [3, -1, 3]).
   - Generate a procedural 1024×512 equirectangular studio softbox canvas converted via `PMREMGenerator` and assign it ONLY to material `envMap` (never `scene.background`) so chrome, steel, metallic edges, and clear acrylic catch crisp 3D reflections without external HDR files.

### 3D Component Architecture
1. **Extruded 3D Die-Cut ID Card Slab (1.5 × 2.0, depth 0.016, beveled)**:
   - Use this exact 20-point normalized `[u, v]` die-cut silhouette with quadratic-bezier rounded corners:
     `[[0.155,0],[0.505,0],[0.58,0.056],[0.935,0.056],[1,0.105],[1,0.85],[0.838,0.98],[0.625,0.98],[0.595,1],[0.505,1],[0.475,0.976],[0.062,0.976],[0,0.928],[0,0.308],[0.036,0.275],[0.036,0.242],[0.018,0.225],[0.018,0.065],[0.072,0.016],[0.132,0.016]]`
   - ExtrudeGeometry metallic beveled slab (`depth: 0.016`, `bevelThickness: 0.004`, `bevelSize: 0.007`, `metalness: 0.84`, `roughness: 0.24`, customizable `edgeColor` default `#D5AA65`) so the 3D thickness is clearly visible at every angle.
   - Front (`z = +0.013`) and mirrored Back (`z = -0.013`, `rotation.y = Math.PI`) `ShapeGeometry` faces with `MeshPhysicalMaterial` (`clearcoat: 0.32`, subtle procedural paper-grain `bumpMap`), textured from 1080×1440 Canvas 2D artwork:
     - **Front**: Obsidian chassis, diagonal carbon lines, top-left accent notch tab, chamfered artwork window (radial sunburst + tech grid + crosshair + micro-barcode), angled divider slash, auto-fitted name + slanted team ribbon, frosted light editorial bio panel with left accent bar + 2-column metadata strip, bottom-right chamfered year corner, metallic outer frame.
     - **Front Image Modes**: Support uploaded/URL images inside the artwork window in 3 modes — `'logo'` (contain + drop shadow), `'avatar'` (circular portrait + metallic gradient ring), and `'cover'` (full-bleed crop) — plus `imageScale` (0.5–2.0) and `imageOffsetY` (-140..140px), with a geometric monogram fallback when no image is set.
     - **Back**: Mirrored silhouette, dot-matrix obsidian grid, crosshair header + status pill, chamfered dual-emblem dark-glass panel (supports optional `backTopImage` & `backBottomImage`), diagonal stripe corner, collector footer + barcode, brushed-chrome outer border.

2. **Conformal 3D Clear Polycarbonate Case (toggleable via `showCase`)**:
   - Conformal die-cut `ExtrudeGeometry` shell (outer `1.66 × 2.20`, inner card recess hole `1.518 × 2.018`, `depth: 0.056`, beveled `0.011 / 0.009`) with an integrated circular eyelet hole at `(0, 1.048, r=0.035)`.
   - Optical acrylic face material (`0xdbe9ef`, opacity `0.24`, clearcoat `1`) + cool-refractive side wall material (`0x5c7380`, opacity `0.54`) + front/back conformal glass-sheen cover windows (`z = ±0.0395`) + `LineLoop` optical edge-refraction contours.
   - Machined-steel eyelet grommet barrel + front/back torus collars at `(0, 1.048)`.
   - Show a bare punch slot on the card when `showCase` is false.

3. **Exact 3D Forged Tactical Carabiner Hardware** (do NOT simplify to a plain ring):
   - Split into `clip` (tilts with rope) and child `clipSwivel` (rotates on Y with card yaw + flip).
   - `clip`: Stitched matte-black leather strap crimp collar (`0.235 × 0.115 × 0.048` beveled at `y = +0.148`) + 2 chrome rivets (`x = ±0.068`) + perpendicular top shackle torus (`y = +0.064`).
   - `clipSwivel`:
     - Forged asymmetric Bezier D-carabiner `ExtrudeGeometry` (`depth: 0.036`, `bevelThickness: 0.02`, `y = +0.072` down to `-0.645`) with 3 cutouts: upper teardrop window, lower-left curved skeletonized slot, and bottom circular eye-ring (`center y = -0.54, r = 0.058`).
     - Raised vertical left spine plate (`x = -0.164, y = -0.255`) with double-sided rotated vertical white typography (`carabinerBrand`) + top chrome rivet.
     - Angled spring-loaded right gate bar (`x = +0.128, y = -0.236, rotZ = -0.37`) with double-sided micro-line + `carabinerCode` / `carabinerTag` + lower chrome hinge rivet.
     - Center diagonal lock-lever arm + left chrome hinge pin.
     - Crisp white `×` + bar micro-mark above the bottom eye-ring (`y = -0.425`).
     - Interlocking perpendicular chrome split-ring torus at `(0, -0.645)` whose bottom `(0, -0.695)` hooks directly into the card eyelet.
   - Support live finishes (`'black-chrome'`, `'titanium'`, `'gold'`) and live spine/gate text updates.

4. **Exact Dual 3D Catmull-Rom Woven Satin Lanyard Straps**:
   - Two `BufferGeometry` ribbon strips (40 Catmull-Rom subdivisions) spreading into a V from the top anchor (`spread: 0.88` desktop / `0.62` narrow) and tapering cleanly into the leather crimp collar with yaw-coupled 3D twist.
   - Repeating 1536×192 `CanvasTexture` with 3 zones: Zone A (`0..420`) 32-ray radial sunburst medallion + centered label; Zone B (`420..1020`) 4 stepped alternating horizontal gradient bands + 3 stacked bold white lines; Zone C (`1020..1536`) offset pixel-step blocks + edition stamp; overlaid with diagonal satin twill weave lines and top/bottom stitched borders.

5. **3D Verlet Rope + Coupled Swivel-Clip Physics & Pointer Interaction**:
   - Fixed 60Hz accumulator with 12 chain nodes, weighted gravity (heavier on bottom clasp node), air drag, subtle sinusoidal ambient breeze, 18 distance-constraint iterations (`0.72/0.28` mass weighting on final link) + bending resistance every 3rd pass.
   - Coupled rigid-body Z-swing (`fs`), X-pitch (`fx`), torsional Y-swivel (`ry`), and spring-damped 180° flip angle (no GSAP).
   - Exact clasp-to-eyelet world locking: transform carabiner split-ring bottom `(0, -0.695, 0)` by `clip.matrixWorld`, then offset card center by `(0, -(showCase ? 1.048 : 0.92) * cardScale, 0)` rotated by card Euler (`order = 'ZXY'`).
   - Raycaster pointer controls: grab & drag card in `Z=0` plane (with lever-arm spin torque + vertical pitch), flick release velocity transfer, and quick click (`<8px`, `<380ms`) to flip 180°.

6. **Built-In Reveal & Motion Animations (Pure Three.js, zero GSAP)**:
   - Behind-card additive golden `cardAura` + rotating 16-ray `rayMesh` + 200-particle 3D golden spark `Points` burst emitter + optional `onReveal` callback for confetti.
   - `playAnimation(type)` supporting: `'dropIn'`, `'goldenAscension'` (zoom + 6π heroic spin + rays + sparks), `'spiralBurst'` (Dutch-tilt + corkscrew spin + bloom), `'prismFlip'` (back-face pause + rapid double-flip), `'showcaseSpin'` (smooth 360° turn), and `'celebrate'` (impulse flick + spark/confetti burst).
   - Live motion API: `setAutoSpin(bool, speed)`, `setPhysicsPreset('realistic' | 'floaty' | 'snappy')`, `setBreeze(0..3)`.

7. **Component API & Optional Customizer**:
   - Expose `updateCard()`, `updateLanyard()`, `setShowCase()`, `flip()`, `impulse()`, `playAnimation()`, `setAutoSpin()`, `setPhysicsPreset()`, `setBreeze()`, `downloadPNG('front' | 'back')`, `exportConfig()`, `resize()`, and `destroy()`.
   - Keep the 3D badge component completely standalone with zero background or chrome; optionally provide a separate 5-tab Customizer panel (Card, Image, Lanyard, Animate, Back) wired to the public API if needed.
```
