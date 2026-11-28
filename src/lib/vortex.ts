export const VORTEX = {
  // Camera
  fov: 38,
  cameraZ: 9.5, // closer = stronger perspective
  parallax: 0.45, // how closely the camera follows the mouse

  // helix (scene units)
  tile: 1.15, // base tile size
  depthScale: [0.85, 1.15] as [number, number], // size multiplier: back, front
  radius: 3.8, // helix radius
  rise: 0.36, // vertical space between icons
  angleStep: 51.43, // angle between successive icons (degrees), negative = reverse direction
  tiltX: 0.12, // inclination of the axis towards the viewer (radians)
  tiltZ: 0.16, // axis tilt to the side (radians)
  backOpacity: 0.28, // transparency of icons on the very back
  travelMargin: 2.2, // the larger they are, the shorter the vertical flight

  // Movement
  turns: 1.6, // how many full revolutions during the section
  idle: 0.06, // slow rotation "idle" (rad/s)
  bloomIn: 0.16, // part of the section where the vortex blooms
  bloomMin: 0.35, // radius at start as a fraction of target

  // Scroll
  screens: 4, // pinning length in screens (with 1.8 multiplier with iconVortex: approx. 7.2)
  maxSpeed: 0.26, // MAXIMUM animation speed (0-1 progress per second)
  follow: 6, // how fast the animation chases the scroll (bigger = livelier)
  wheel: 1.15, // mouse wheel multiplier during swirl (outside it 0.9, see useSmoothScroll)
};

export const DOCK = {
  // standardized filenames, in order from left to right
  icons: [
    "vscode",
    "pycharm",
    "python",
    "github",
    "git",
    "vitejs",
    "react",
    "typescript",
  ],
  start: 0.6, // section progression where the flight to the dock begins
  end: 0.86, // progress where the icons are already in the dock
  stagger: 0.045, // delay between successive icons (from center to side)

  // lot ikon
  lift: 1.3, // arc upwards (scene units)
  arc: 3.2, // throwing an arc towards the viewer
  swing: 0.9, // lateral deflection of the arc (alternately)
  spin: 0.9, // icon rotation in flight (rad), fades to zero on landing
  pop: 0.2, // "jump in" size just before landing
  glow: 0.6, // glow brightness around the icon in flight
  dolly: 0.8, // how hard the camera zooms in during flight
  scatter: 0.4, // how far the remaining icons scatter

  // Dock
  size: "clamp(30px,3.3vw,42px)", // icon size at rest
  gap: "clamp(8px,1.1vw,16px)", // space between icons
  pad: "clamp(10px,1.2vw,18px)", // inner margin of the strip on the sides
  magnify: 0.45, // zoom under cursor (0.45 = 1.45x); the bar is counted at a maximum of 1.5x
  sigma: 52, // magnification range (px), adjusted to the icon spacing
  stiffness: 260, // spring stiffness icons
  damping: 22, // spring damping icons
};

// Order of icons on the helix (standardized filenames:
// lowercase letters, without spaces, dots or dashes, e.g. "Tailwind CSS.png" -> "tailwindcss").
// The icons from the dock are placed in the center so that they are visible during flight.
// Missing files are skipped and those not included go to the end.
export const ORDER = [
  "html5",
  "css3",
  "nodejs",
  "postman",
  "mongodb",
  "figma",
  "javascript",
  "sqlite",
  "express",
  "linux",
  "vscode",
  "tailwindcss",
  "pycharm",
  "gsap",
  "python",
  "npm",
  "github",
  "fastapi",
  "git",
  "postgresql",
  "vitejs",
  "prettier",
  "react",
  "redis",
  "typescript",
  "vercel",
  "nextjs",
  "threejs",
  "docker",
  "windows11",
];

export const clamp = (v: number, min: number, max: number) =>
  Math.min(Math.max(v, min), max);

export const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

// even softer ends than smoothstep (perfect for a "buttery" flight)
export const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
