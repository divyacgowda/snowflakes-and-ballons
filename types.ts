export type EffectType = 'snowflakes' | 'balloons' | 'none';

export interface LogEntry {
  id: string;
  time: string;
  category: 'SYS' | 'ENV' | 'CFG' | 'USR';
  text: string;
}

export interface Particle {
  id: string;
  type: 'snowflake' | 'balloon';
  x: number;          // current horizontal position in pixels
  y: number;          // current vertical position in pixels
  vx: number;         // current horizontal velocity in pixels per second
  vy: number;         // current vertical velocity in pixels per second
  size: number;       // width/height in pixels
  color: string;      // visual color value
  opacity: number;    // visibility factor
  rotation: number;   // current rotation angle in degrees
  rotationSpeed: number; // angular velocity degrees per second
  balloonAngle: number; // gentle sway tilt parameter
  swayPhase: number;  // current phase of horizontal harmonic sway
  swaySpeed: number;  // frequency of sway cycle
  swayAmp: number;    // amplitude of sway cycle
  delay: number;      // initial negative offset/delay time in seconds
  blur: number;       // cinematic focal blur depth-of-field in pixels
}

