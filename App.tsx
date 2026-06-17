import React, { useState, useEffect, useRef } from 'react';
import { 
  Activity, 
  Sliders, 
  Volume2, 
  VolumeX, 
  RotateCcw, 
  Play, 
  Pause, 
  Download, 
  Maximize2, 
  Flame, 
  Compass, 
  Grid,
  TrendingUp,
  Award,
  Terminal
} from 'lucide-react';

// --- PHYSICS & LOG TYPES ---
interface Particle {
  id: number;
  type: 'snow' | 'balloon';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  mass: number;
  color: string;
  stringOffset: number;
  angle: number;
  spin: number;
  energy: number;
}

interface EventLog {
  id: string;
  time: string;
  type: 'SPAWN' | 'PHYSICS' | 'SYSTEM' | 'WARNING';
  message: string;
}

// --- SYNTHESIZER ---
class LiveAudioSynth {
  private ctx: AudioContext | null = null;
  public enabled: boolean = false;

  private init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  }

  playBeep(freq: number, type: 'sine' | 'triangle' | 'sawtooth' = 'sine', duration = 0.08, volume = 0.03) {
    if (!this.enabled) return;
    try {
      this.init();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      gainNode.gain.setValueAtTime(volume, this.ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);
      osc.connect(gainNode);
      gainNode.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (_) {}
  }
}

const synth = new LiveAudioSynth();

export default function App() {
  // --- INTRINSIC STATES ---
  const [booting, setBooting] = useState(true);
  const [bootProgress, setBootProgress] = useState(0);
  const [bootStage, setBootStage] = useState('CALIBRATING PHYSICS GRID');
  
  // Header clock & audio toggle
  const [currentTime, setCurrentTime] = useState('00:00:00');
  const [soundOn, setSoundOn] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  
  // Custom Sliders
  const [particleLimit, setParticleLimit] = useState(300);
  const [spawnRate, setSpawnRate] = useState(15);
  const [simMode, setSimMode] = useState<'snow' | 'mixed' | 'balloons'>('mixed');
  const [gravity, setGravity] = useState(1.0);
  const [windX, setWindX] = useState(2.0);
  const [turbulence, setTurbulence] = useState(0.25);
  const [buoyancy, setBuoyancy] = useState(1.8);
  const [drag, setDrag] = useState(0.04);
  const [particleScale, setParticleScale] = useState(1.2);
  const [compositeMode, setCompositeMode] = useState<'source-over' | 'screen' | 'lighter'>('screen');
  const [trailLength, setTrailLength] = useState(3);
  const [alpha, setAlpha] = useState(0.8);

  // Overlays
  const [showThermal, setShowThermal] = useState(false);
  const [showVectors, setShowVectors] = useState(false);
  const [showWindGrid, setShowWindGrid] = useState(false);
  const [showGrid, setShowGrid] = useState(true);

  // Operational simulation state
  const [simPaused, setSimPaused] = useState(false);

  // Live indicators & charts state
  const [fps, setFps] = useState(60);
  const [particlesCount, setParticlesCount] = useState(0);
  const [avgSpeed, setAvgSpeed] = useState(0.0);
  const [speedTrend, setSpeedTrend] = useState<'up' | 'down'>('up');
  const [kineticEnergy, setKineticEnergy] = useState(0);
  const [uptimeStr, setUptimeStr] = useState('00:00:00');
  const [cpuEstimate, setCpuEstimate] = useState(12);
  const [memEstimate, setMemEstimate] = useState(145.2);
  const [renderTime, setRenderTime] = useState(1.5);
  
  // Logs
  const [events, setEvents] = useState<EventLog[]>([]);

  // Simulation metrics
  const [ratioSnow, setRatioSnow] = useState(50);
  const [totalSpawned, setTotalSpawned] = useState(0);
  const [collisionEventsSec, setCollisionEventsSec] = useState(0);
  const [peakCollisions, setPeakCollisions] = useState(0);
  const collisionCountRef = useRef(0);

  // References
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const interactionRef = useRef({
    isMouseDown: false,
    startX: 0,
    startY: 0,
    currX: 0,
    currY: 0,
    zoom: 1.0,
    panX: 0,
    panY: 0
  });

  const fpsHistoryRef = useRef<number[]>(new Array(60).fill(60));
  const collisionHistoryRef = useRef<number[]>(new Array(60).fill(0));
  const activeParticlesRef = useRef<Particle[]>([]);
  const spawnedCountRef = useRef(0);
  const uptimeSecondsRef = useRef(0);
  const animationRef = useRef<number | null>(null);

  const BAL_COLORS = [
    '#00D4FF', '#EF4444', '#10B981', '#F59E0B', 
    '#EC4899', '#8B5CF6', '#3B82F6', '#14B8A6'
  ];

  // Helper sync logic for simulation loop
  const settingsRef = useRef({
    particleLimit,
    spawnRate,
    simMode,
    gravity,
    windX,
    turbulence,
    buoyancy,
    drag,
    particleScale,
    compositeMode,
    trailLength,
    alpha,
    showThermal,
    showVectors,
    showWindGrid,
    showGrid,
    simPaused
  });

  useEffect(() => {
    settingsRef.current = {
      particleLimit,
      spawnRate,
      simMode,
      gravity,
      windX,
      turbulence,
      buoyancy,
      drag,
      particleScale,
      compositeMode,
      trailLength,
      alpha,
      showThermal,
      showVectors,
      showWindGrid,
      showGrid,
      simPaused
    };
  }, [
    particleLimit, spawnRate, simMode, gravity, windX, turbulence,
    buoyancy, drag, particleScale, compositeMode, trailLength, alpha,
    showThermal, showVectors, showWindGrid, showGrid, simPaused
  ]);

  // Audio trigger
  useEffect(() => {
    synth.enabled = soundOn;
  }, [soundOn]);

  // --- BOOT PROCESSOR ---
  useEffect(() => {
    let timer: any;
    const stages = [
      { prg: 25, label: 'CALIBRATING CORE LAUNCH GRID...' },
      { prg: 50, label: 'LOADING TURBULENT DYNAMICS DATABASE...' },
      { prg: 75, label: 'SYNCHRONIZING VECTOR HARMONIZERS...' },
      { prg: 100, label: 'SYSTEM DIAGNOSTICS OPTIMAL. LAUNCHING ENGINE v2.4...' }
    ];

    const runBoot = () => {
      setBootProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer);
          setTimeout(() => {
            setBooting(false);
            addLog('SYSTEM', 'Atmos Core simulation online. All telemetry links nominal.');
            synth.playBeep(880, 'sine', 0.25, 0.05);
          }, 350);
          return 100;
        }

        const next = prev + 4;
        const phase = stages.find(s => next <= s.prg) || stages[stages.length - 1];
        setBootStage(phase.label);
        
        if (Math.random() < 0.2) {
          synth.playBeep(440 + next * 4, 'triangle', 0.04, 0.01);
        }
        return next;
      });
    };

    timer = setInterval(runBoot, 90);
    return () => clearInterval(timer);
  }, []);

  // --- TIME CLOCK & UPTIME MONITOR ---
  useEffect(() => {
    const timeTicking = setInterval(() => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString('en-US', { hour12: false })
      );

      if (!booting && !simPaused) {
        uptimeSecondsRef.current += 1;
        const hrs = String(Math.floor(uptimeSecondsRef.current / 3600)).padStart(2, '0');
        const mins = String(Math.floor((uptimeSecondsRef.current % 3600) / 60)).padStart(2, '0');
        const secs = String(uptimeSecondsRef.current % 60).padStart(2, '0');
        setUptimeStr(`${hrs}:${mins}:${secs}`);

        // Update real memory fluctuations
        setMemEstimate(140 + Math.sin(uptimeSecondsRef.current * 0.1) * 8 + Math.random() * 2);
      }
    }, 1000);
    return () => clearInterval(timeTicking);
  }, [booting, simPaused]);

  // --- LOG WRITER ---
  const addLog = (type: 'SPAWN' | 'PHYSICS' | 'SYSTEM' | 'WARNING', message: string) => {
    const timeStr = new Date().toLocaleTimeString('en-US', { hour12: false }) + '.' + String(Date.now() % 1000).padStart(3, '0');
    const newEntry: EventLog = {
      id: Math.random().toString(36).substr(2, 9),
      time: timeStr,
      type,
      message
    };
    setEvents(prev => [newEntry, ...prev.slice(0, 19)]);
  };

  // --- KINETIC SIM ENGINE ---
  useEffect(() => {
    if (booting) return;

    let localFrame = 0;
    let particlesArray: Particle[] = activeParticlesRef.current;
    let lastTime = performance.now();
    let secondAccumulator = 0;
    let framesThisSecond = 0;
    let lastAvgSpeed = 0;

    const spawnParticle = (cx?: number, cy?: number, forceType?: 'snow' | 'balloon') => {
      const isSnow = forceType 
        ? forceType === 'snow'
        : settingsRef.current.simMode === 'snow'
          ? true
          : settingsRef.current.simMode === 'balloons'
            ? false
            : Math.random() < 0.5;

      const scale = settingsRef.current.particleScale;
      const sizeValue = isSnow 
        ? (3 + Math.random() * 5) * scale
        : (10 + Math.random() * 10) * scale;

      const p: Particle = {
        id: ++spawnedCountRef.current,
        type: isSnow ? 'snow' : 'balloon',
        x: cx ?? (Math.random() * (canvasRef.current?.width || 800)),
        y: cy ?? (isSnow ? -15 : (canvasRef.current?.height || 600) + 20),
        vx: isSnow ? (Math.random() - 0.5) * 1.5 : (Math.random() - 0.5) * 1.0,
        vy: isSnow ? (1.5 + Math.random() * 2) : -(1.0 + Math.random() * 2.0),
        size: sizeValue,
        mass: isSnow ? sizeValue * 0.12 : sizeValue * 0.3,
        color: isSnow ? '#FFFFFF' : BAL_COLORS[Math.floor(Math.random() * BAL_COLORS.length)],
        stringOffset: Math.random() * 100,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.04,
        energy: 0
      };

      particlesArray.push(p);
      setTotalSpawned(p.id);
    };

    // Main animation pipeline
    const loop = (timestamp: number) => {
      if (simPaused) {
        lastTime = timestamp;
        animationRef.current = requestAnimationFrame(loop);
        return;
      }

      const elapsed = timestamp - lastTime;
      lastTime = timestamp;
      setRenderTime(parseFloat(elapsed.toFixed(1)));
      
      framesThisSecond++;
      secondAccumulator += elapsed;
      if (secondAccumulator >= 1000) {
        const computedFps = Math.round((framesThisSecond * 1000) / secondAccumulator);
        setFps(computedFps);
        
        // Push to rolling FPS history graph
        fpsHistoryRef.current = [...fpsHistoryRef.current.slice(1), computedFps];
        
        // Push collision count trace code
        const colVal = collisionCountRef.current;
        collisionHistoryRef.current = [...collisionHistoryRef.current.slice(1), colVal];
        setCollisionEventsSec(colVal);
        setPeakCollisions(p => Math.max(p, colVal));
        collisionCountRef.current = 0;

        framesThisSecond = 0;
        secondAccumulator = 0;

        // Metric calculations
        if (particlesArray.length > 0) {
          let speedSum = 0;
          let keSum = 0;
          let activeSnowNum = 0;

          particlesArray.forEach(p => {
            const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
            speedSum += speed;
            keSum += 0.5 * p.mass * speed * speed;
            if (p.type === 'snow') activeSnowNum++;
          });

          const currentAvg = parseFloat((speedSum / particlesArray.length).toFixed(2));
          setAvgSpeed(currentAvg);
          setSpeedTrend(currentAvg >= lastAvgSpeed ? 'up' : 'down');
          lastAvgSpeed = currentAvg;
          
          setKineticEnergy(Math.round(keSum));
          setRatioSnow(Math.round((activeSnowNum / particlesArray.length) * 100));
        } else {
          setAvgSpeed(0);
          setRatioSnow(0);
          setKineticEnergy(0);
        }
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) {
        animationRef.current = requestAnimationFrame(loop);
        return;
      }

      // Live sizing responsiveness on resizing
      if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) {
        canvas.width = canvas.clientWidth;
        canvas.height = canvas.clientHeight;
      }

      const W = canvas.width;
      const H = canvas.height;

      localFrame++;

      // Trigger standard physics timers & spawns
      const config = settingsRef.current;
      if (particlesArray.length < config.particleLimit && localFrame % Math.max(1, Math.round(60 / config.spawnRate)) === 0) {
        spawnParticle();
      }

      // Air density maps
      const stepStart = performance.now();

      // Interactions variables
      const mouse = interactionRef.current;
      const zoom = mouse.zoom;
      const windVelX = config.windX;

      // 1. CLEAR CANVAS STAGE USING VELOCITY TRAIL INTENSITIES
      ctx.save();
      if (config.trailLength > 0) {
        ctx.fillStyle = `rgba(10, 14, 26, ${1 / (config.trailLength + 1.2)})`;
        ctx.fillRect(0, 0, W, H);
      } else {
        ctx.clearRect(0, 0, W, H);
      }

      // Zoom + Panning Transformations
      ctx.translate(W / 2, H / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-W / 2 + mouse.panX, -H / 2 + mouse.panY);

      // Render background thermal overlays
      if (config.showThermal) {
        // Red thermic plume center at X: 70% width
        const plumeX = W * 0.7;
        const gradient = ctx.createRadialGradient(plumeX, H, 50, plumeX, H, H);
        gradient.addColorStop(0, 'rgba(239, 68, 68, 0.25)'); // Rising Red plume
        gradient.addColorStop(0.35, 'rgba(245, 158, 11, 0.12)'); // Thermal Amber warm zone
        gradient.addColorStop(1, 'rgba(0, 212, 255, 0.04)'); // Cyan cold areas
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, W, H);
      }

      // Technical reference grid background
      if (config.showGrid) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
        ctx.lineWidth = 1;
        const gridGap = 60;
        ctx.beginPath();
        for (let x = 0; x < W; x += gridGap) {
          ctx.moveTo(x, 0); ctx.lineTo(x, H);
        }
        for (let y = 0; y < H; y += gridGap) {
          ctx.moveTo(0, y); ctx.lineTo(W, y);
        }
        ctx.stroke();

        // Technical crosshairs ticks
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.font = '9px JetBrains Mono';
        for (let x = gridGap; x < W; x += gridGap * 2) {
          for (let y = gridGap; y < H; y += gridGap * 2) {
            ctx.fillText(`+`, x - 3, y + 3);
            if (x === gridGap && y < H - 100) {
              ctx.fillText(`Y:${Math.round(y)}PX`, 8, y - 4);
            }
          }
          ctx.fillText(`X:${Math.round(x)}PX`, x - 15, H - 8);
        }
      }

      // Wind Vector Field Arrows
      if (config.showWindGrid) {
        ctx.strokeStyle = 'rgba(0, 212, 255, 0.08)';
        ctx.fillStyle = 'rgba(0, 212, 255, 0.16)';
        ctx.lineWidth = 1;
        const arrowStep = 80;
        for (let x = 40; x < W; x += arrowStep) {
          for (let y = 40; y < H; y += arrowStep) {
            // Apply wind field model
            const noise = Math.sin(y * 0.01 + localFrame * 0.04) * config.turbulence * 4.0;
            const finalWx = windVelX + noise;
            const finalWy = Math.cos(x * 0.01 + localFrame * 0.04) * config.turbulence * 2.0;
            
            ctx.save();
            ctx.translate(x, y);
            const angle = Math.atan2(finalWy, finalWx || 0.0001);
            ctx.rotate(angle);
            
            // Render directional vector line
            const vLen = Math.min(25, Math.sqrt(finalWx*finalWx + finalWy*finalWy) * 2.5);
            ctx.beginPath();
            ctx.moveTo(-vLen / 2, 0);
            ctx.lineTo(vLen / 2, 0);
            ctx.lineTo(vLen / 2 - 4, -3);
            ctx.moveTo(vLen / 2, 0);
            ctx.lineTo(vLen / 2 - 4, 3);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // Drag arrow blast dynamic drawing code
      if (mouse.isMouseDown) {
        ctx.strokeStyle = '#00D4FF';
        ctx.fillStyle = 'rgba(0, 212, 255, 0.2)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(mouse.startX, mouse.startY, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(mouse.startX, mouse.startY);
        ctx.lineTo(mouse.currX, mouse.currY);
        ctx.stroke();

        // Arrow head
        const ang = Math.atan2(mouse.currY - mouse.startY, mouse.currX - mouse.startX);
        ctx.save();
        ctx.translate(mouse.currX, mouse.currY);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-8, -5);
        ctx.lineTo(-8, 5);
        ctx.closePath();
        ctx.fillStyle = '#00D4FF';
        ctx.fill();
        ctx.restore();
      }

      // 2. PARTICLE PROCESSING & COMPOSITING
      ctx.globalCompositeOperation = config.compositeMode;
      ctx.globalAlpha = config.alpha;

      // Update and Draw Particles
      for (let i = particlesArray.length - 1; i >= 0; i--) {
        const p = particlesArray[i];

        // Spatial and thermal properties
        const thermalActive = config.showThermal && p.type === 'balloon';
        const tPlumeX = W * 0.7;
        const inPlume = Math.abs(p.x - tPlumeX) < 180;

        // Apply dynamic force vectors
        let ax = 0;
        let ay = 0;

        // Turbulence model
        const tNoiseX = Math.sin(p.y * 0.02 + localFrame * 0.04) * config.turbulence * 1.8;
        const tNoiseY = Math.cos(p.x * 0.02 + localFrame * 0.04) * config.turbulence * 1.0;

        if (p.type === 'snow') {
          // Gravitational Snow behavior: gravity is downward
          ay += config.gravity * 0.05 * p.mass;
          // Lateral wind sway drift
          ax += (windVelX + tNoiseX) * 0.015;
          ay += tNoiseY * 0.005;
        } else {
          // Buoyancy Lift balloon rise physics
          const plumeLift = (thermalActive && inPlume) ? 1.5 : 1.0;
          const buoyancyForce = config.buoyancy * 0.04 * plumeLift;
          const gravityWeight = config.gravity * 0.015;
          ay -= (buoyancyForce - gravityWeight);
          
          // Lateral wind drift + Thermal center attraction line
          ax += (windVelX + tNoiseX) * 0.012;
          if (thermalActive) {
            const pullDirection = tPlumeX - p.x;
            ax += pullDirection * 0.00015 * config.buoyancy;
          }
        }

        // Apply force velocity increments
        p.vx += ax;
        p.vy += ay;

        // Friction and drag dampening
        p.vx *= (1 - config.drag);
        p.vy *= (1 - config.drag);

        // Core translation update
        p.x += p.vx;
        p.y += p.vy;

        // Spin rotation increments
        p.angle += p.spin;

        // Particle vectors display
        if (config.showVectors) {
          ctx.save();
          ctx.strokeStyle = p.type === 'snow' ? '#00D4FF' : '#FFD700';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.vx * 3.5, p.y + p.vy * 3.5);
          ctx.stroke();
          ctx.restore();
        }

        // --- DRAW SPECIES ---
        if (p.type === 'snow') {
          // 6-arm dendritic custom geometry sketch
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.lineWidth = Math.max(1.0, p.size * 0.15);
          ctx.beginPath();
          for (let branch = 0; branch < 6; branch++) {
            ctx.moveTo(0, 0);
            ctx.lineTo(p.size, 0);
            
            const sideArm = p.size * 0.45;
            ctx.moveTo(p.size * 0.5, 0);
            ctx.lineTo(p.size * 0.5 + sideArm * 0.5, sideArm * 0.82);
            ctx.moveTo(p.size * 0.5, 0);
            ctx.lineTo(p.size * 0.5 + sideArm * 0.5, -sideArm * 0.82);
            
            ctx.rotate(Math.PI / 3);
          }
          ctx.stroke();
          ctx.restore();
        } else {
          // Gloss oval balloon drawing
          ctx.save();
          ctx.translate(p.x, p.y);
          
          // String
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, p.size);
          ctx.quadraticCurveTo(
            Math.sin(localFrame * 0.15 + p.stringOffset) * 6,
            p.size * 1.8,
            Math.sin(localFrame * 0.1 + p.stringOffset) * 3,
            p.size * 3.3
          );
          ctx.stroke();

          // Knot tie
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, p.size);
          ctx.lineTo(-p.size * 0.2, p.size * 1.15);
          ctx.lineTo(p.size * 0.2, p.size * 1.15);
          ctx.closePath();
          ctx.fill();

          // Body elliptic bubble representation
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.82, p.size, 0, 0, Math.PI * 2);
          ctx.fill();

          // Gloss reflecting specular light
          ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.beginPath();
          ctx.ellipse(-p.size * 0.32, -p.size * 0.42, p.size * 0.18, p.size * 0.28, -Math.PI / 6, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();
        }

        // Collision Matrix intersection checks (fast subset search bounds)
        for (let j = 0; j < i; j++) {
          const target = particlesArray[j];
          const distDx = p.x - target.x;
          const distDy = p.y - target.y;
          const radiusSum = p.size + target.size;
          if (distDx*distDx + distDy*distDy < radiusSum*radiusSum) {
            // Collision contact event registered!
            collisionCountRef.current += 1;
            // Generate elastic micro-vector push
            const angleVal = Math.atan2(distDy, distDx);
            const bouncePower = 0.05;
            p.vx += Math.cos(angleVal) * bouncePower;
            p.vy += Math.sin(angleVal) * bouncePower;
            target.vx -= Math.cos(angleVal) * bouncePower;
            target.vy -= Math.sin(angleVal) * bouncePower;
          }
        }

        // Cleanup out of bounds recycling
        let obsolete = false;
        if (p.type === 'snow') {
          if (p.y > H + 20 || p.x < -30 || p.x > W + 30) {
            obsolete = true;
          }
        } else {
          if (p.y < -35 || p.x < -30 || p.x > W + 30) {
            obsolete = true;
          }
        }

        if (obsolete) {
          particlesArray.splice(i, 1);
        }
      }

      ctx.restore();

      // UI update loops
      const stepTimeElapsed = performance.now() - stepStart;
      setCpuEstimate(Math.min(100, Math.max(2, Math.round((stepTimeElapsed / 16.6) * 100))));
      setParticlesCount(particlesArray.length);

      // Symmetrical Compass drawing on Bottom wind card
      drawCompassRadar(windVelX);

      // Speed Distribution histogram rendering on Bottom Card 4
      drawVelocityHistogram(particlesArray);

      animationRef.current = requestAnimationFrame(loop);
    };

    animationRef.current = requestAnimationFrame(loop);
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [booting, simPaused]);

  // --- COMPASS RADAR GRAPHICS ---
  const drawCompassRadar = (wx: number) => {
    const canvas = document.getElementById('wind-compass') as HTMLCanvasElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const r = canvas.width / 2 - 8;

    // Outer radar ring
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.2)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // Crosshairs
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath();
    ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy);
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r);
    ctx.stroke();

    // Wind direction arrow
    ctx.strokeStyle = '#00D4FF';
    ctx.fillStyle = '#00D4FF';
    ctx.lineWidth = 2.5;
    ctx.save();
    ctx.translate(cx, cy);
    // Map wx speed to rotation angles
    const speedAngle = Math.atan2(0, wx || 0.001);
    ctx.rotate(speedAngle);
    
    // Draw neon indicator pointer
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, 0);
    ctx.lineTo(r * 0.7, 0);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(r * 0.7, 0);
    ctx.lineTo(r * 0.35, -5);
    ctx.lineTo(r * 0.35, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // --- HISTOGRAM MATRIX ENGINE ---
  const drawVelocityHistogram = (particles: Particle[]) => {
    const canvas = document.getElementById('velocity-histogram') as HTMLCanvasElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const buckets = new Array(8).fill(0);
    // Bucket sizes: 0-1, 1-2, 2-3, 3-4, 4-5, 5-6, 6-7, 7+ m/s
    particles.forEach(p => {
      const sp = Math.sqrt(p.vx*p.vx + p.vy*p.vy);
      const idx = Math.min(7, Math.floor(sp));
      buckets[idx]++;
    });

    const maxCount = Math.max(1, ...buckets);
    const gap = 3;
    const itemW = (canvas.width / 8);

    // Grid support indicators
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    for (let hLine = 1; hLine <= 3; hLine++) {
      const yL = canvas.height * (hLine / 4);
      ctx.beginPath();
      ctx.moveTo(0, yL); ctx.lineTo(canvas.width, yL);
      ctx.stroke();
    }

    // Draw bars
    ctx.fillStyle = 'rgba(245, 158, 11, 0.6)';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1;

    for (let i = 0; i < 8; i++) {
      const bh = (buckets[i] / maxCount) * (canvas.height - 12);
      const rx = i * itemW + gap;
      const ry = canvas.height - bh;
      const rw = itemW - gap * 2;

      ctx.fillRect(rx, ry, rw, bh);
      ctx.strokeRect(rx, ry, rw, bh);

      // Text ticks
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.font = '7px JetBrains Mono';
      ctx.fillText(`${i}G`, rx + rw/2 - 3, canvas.height - 2);
    }
  };

  // --- CHART LINE PLOT INTEGRATIONS ---
  const renderTelemetrySparkline = (canvasId: string, data: number[], colorUpper: string, colorUnder: string) => {
    const canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const minVal = Math.min(0, ...data);
    const maxVal = Math.max(1, ...data);
    const range = maxVal - minVal;

    ctx.beginPath();
    const wStep = canvas.width / (data.length - 1);
    for (let i = 0; i < data.length; i++) {
      const cx = i * wStep;
      const cy = canvas.height - ((data[i] - minVal) / range) * (canvas.height - 4) - 2;
      if (i === 0) {
        ctx.moveTo(cx, cy);
      } else {
        ctx.lineTo(cx, cy);
      }
    }
    ctx.strokeStyle = colorUpper;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Fill underneath the graph lines
    ctx.lineTo(canvas.width, canvas.height);
    ctx.lineTo(0, canvas.height);
    ctx.closePath();
    ctx.fillStyle = colorUnder;
    ctx.fill();
  };

  // Fire trace updates
  useEffect(() => {
    if (booting) return;
    const updateSparklines = setInterval(() => {
      renderTelemetrySparkline('fps-sparkline', fpsHistoryRef.current, '#00D4FF', 'rgba(0, 212, 255, 0.1)');
      renderTelemetrySparkline('collisions-sparkline', collisionHistoryRef.current, '#EF4444', 'rgba(239, 68, 68, 0.1)');
    }, 1000);
    return () => clearInterval(updateSparklines);
  }, [booting]);

  // --- ACTIONS ---
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    
    // Convert to relative coordinate scaling
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;

    // Core vector math explosion spawner (20 particles burst)
    addLog('SPAWN', `Fired kinetic payload force explosion burst centered at [X: ${Math.round(mx)}, Y: ${Math.round(my)}]`);
    synth.playBeep(320, 'sawtooth', 0.2, 0.08);

    const scale = settingsRef.current.particleScale;
    for (let count = 0; count < 20; count++) {
      const degree = Math.random() * Math.PI * 2;
      const pushForce = 3.0 + Math.random() * 4.5;
      const forceSnow = Math.random() < 0.5;
      
      const sizeValue = forceSnow 
        ? (3 + Math.random() * 5) * scale
        : (10 + Math.random() * 8) * scale;

      const p: Particle = {
        id: ++spawnedCountRef.current,
        type: forceSnow ? 'snow' : 'balloon',
        x: mx,
        y: my,
        vx: Math.cos(degree) * pushForce,
        vy: Math.sin(degree) * pushForce,
        size: sizeValue,
        mass: forceSnow ? sizeValue * 0.12 : sizeValue * 0.3,
        color: forceSnow ? '#FFFFFF' : BAL_COLORS[Math.floor(Math.random() * BAL_COLORS.length)],
        stringOffset: Math.random() * 100,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.05,
        energy: 0
      };
      activeParticlesRef.current.push(p);
    }
  };

  const startDragVector = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    interactionRef.current.isMouseDown = true;
    const rx = (e.clientX - rect.left) * scaleX;
    const ry = (e.clientY - rect.top) * scaleY;
    interactionRef.current.startX = rx;
    interactionRef.current.startY = ry;
    interactionRef.current.currX = rx;
    interactionRef.current.currY = ry;
  };

  const handleDragVectorMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const mouse = interactionRef.current;
    if (!mouse.isMouseDown || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = canvasRef.current.width / rect.width;
    const scaleY = canvasRef.current.height / rect.height;

    mouse.currX = (e.clientX - rect.left) * scaleX;
    mouse.currY = (e.clientY - rect.top) * scaleY;
  };

  const applyDragVectorWind = () => {
    const mouse = interactionRef.current;
    if (!mouse.isMouseDown) return;
    mouse.isMouseDown = false;

    const dx = mouse.currX - mouse.startX;
    const dy = mouse.currY - mouse.startY;
    const distanceLength = Math.sqrt(dx*dx + dy*dy);

    if (distanceLength > 15) {
      // Create local gale force vector blast!
      const pushX = dx * 0.06;
      const pushY = dy * 0.06;
      addLog('PHYSICS', `Wind Draft Blast vector applied: Magnitude ${distanceLength.toFixed(1)}px, vector components [${pushX.toFixed(1)}, ${pushY.toFixed(1)}]`);
      synth.playBeep(180, 'sawtooth', 0.25, 0.06);

      activeParticlesRef.current.forEach(p => {
        // Find distance to vector lines or origin
        const midDx = p.x - mouse.startX;
        const midDy = p.y - mouse.startY;
        const centerDist = Math.sqrt(midDx*midDx + midDy*midDy);
        
        if (centerDist < 250) {
          const powerRatio = (250 - centerDist) / 250;
          p.vx += pushX * powerRatio;
          p.vy += pushY * powerRatio;
        }
      });
    }
  };

  const handleZoomWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const zFactor = e.deltaY < 0 ? 1.05 : 0.95;
    interactionRef.current.zoom = Math.min(3.0, Math.max(0.6, interactionRef.current.zoom * zFactor));
    synth.playBeep(640, 'sine', 0.05, 0.01);
  };

  const toggleFullscreen = () => {
    const container = document.getElementById('engine-canvas-container');
    if (!container) return;
    if (!document.fullscreenElement) {
      container.requestFullscreen().catch(() => {});
      addLog('SYSTEM', 'Workspace expanded to hardware fullscreen viewer panel mode.');
    } else {
      document.exitFullscreen();
    }
    synth.playBeep(520, 'sine', 0.08, 0.02);
  };

  const handleResetSimulation = () => {
    activeParticlesRef.current = [];
    setTotalSpawned(0);
    spawnedCountRef.current = 0;
    uptimeSecondsRef.current = 0;
    setPeakCollisions(0);
    collisionCountRef.current = 0;
    addLog('SYSTEM', 'Cleared dynamic buffers. Initializing pristine core sandbox simulation.');
    synth.playBeep(330, 'triangle', 0.35, 0.08);
  };

  const handleExportPNG = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    // Render high quality static snapshot and watermark metadata
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = canvas.width;
    exportCanvas.height = canvas.height;
    const exportCtx = exportCanvas.getContext('2d');
    if (!exportCtx) return;

    // Copy frames
    exportCtx.drawImage(canvas, 0, 0);

    // Dynamic futuristic telemetry watermark stamps
    exportCtx.fillStyle = '#00D4FF';
    exportCtx.font = '11px JetBrains Mono';
    exportCtx.fillText('⬡ ATMOS // DYNAMICS ENGINE DIAGNOSTIC CAPTURE', 20, exportCanvas.height - 45);
    exportCtx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    exportCtx.font = '9px JetBrains Mono';
    const metadataText = `TIMESTAMP: 2026-06-17 // RELATIVE UPTIME: ${uptimeStr} // ACTIVE NODES: ${particlesCount} // SIM LEVEL: ${simMode.toUpperCase()}`;
    exportCtx.fillText(metadataText, 20, exportCanvas.height - 25);

    try {
      const dataUrl = exportCanvas.toDataURL('image/png');
      const virtualDownloadLink = document.createElement('a');
      virtualDownloadLink.download = `ATMOS_SIM_SNAPSHOT_${Date.now()}.png`;
      virtualDownloadLink.href = dataUrl;
      virtualDownloadLink.click();
      addLog('SYSTEM', 'Successfully generated and saved simulation diagnostic canvas capture artifact.');
      synth.playBeep(440, 'sine', 0.15, 0.05);
    } catch (_) {}
  };

  // --- RENDERING VIEWS ---
  if (booting) {
    return (
      <div className="fixed inset-0 bg-[#0A0E1A] text-slate-100 flex flex-col items-center justify-center font-mono select-none px-6 z-50">
        <div className="w-full max-w-sm space-y-6 text-center">
          <div className="flex justify-center">
            <div className="w-14 h-14 rounded-xl border border-[#00D4FF]/35 bg-[#0D1117] flex items-center justify-center text-[#00D4FF] text-2xl font-black animate-pulse shadow-[0_0_20px_rgba(0,212,255,0.2)]">
              ⬡
            </div>
          </div>
          
          <div className="space-y-1.5 ">
            <h1 className="text-sm font-black tracking-[0.25em] text-slate-300">ATMOS ENGINE v2.4</h1>
            <p className="text-[10px] text-slate-500 font-bold">ATMOSPHERIC FLUID SIMULATOR INTERFACE</p>
          </div>

          <div className="space-y-2">
            <div className="h-2 w-full bg-[#111827] rounded-full border border-white/[0.04] p-[1px] overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-[#00D4FF] via-[#10B981] to-[#00D4FF] rounded-full transition-all duration-300 shadow-[0_0_10px_rgba(0,212,255,0.8)]"
                style={{ width: `${bootProgress}%` }}
              />
            </div>
            <div className="flex justify-between items-center text-[9px] text-slate-400">
              <span className="font-bold text-left animate-pulse uppercase max-w-[85%] truncate">{bootStage}</span>
              <span className="font-mono font-black">{bootProgress}%</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 w-screen h-screen bg-[#0A0E1A] text-slate-200 flex flex-col overflow-hidden font-sans select-none relative">
      
      {/* 1. TOP HEADER BAR */}
      <header className="h-14 bg-[#0D1117] border-b border-white/[0.08] flex items-center justify-between px-6 z-40 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-[#00D4FF] text-xl font-black">⬡</span>
          <h1 className="text-xs font-black tracking-[0.2em] text-[#00D4FF] uppercase font-mono">
            ATMOS // DYNAMICS ENGINE v2.4
          </h1>
        </div>

        {/* 4 CORE STATE BADGES */}
        <div className="hidden md:flex items-center gap-4 text-[9px] font-mono">
          <div className="flex items-center gap-2 px-2.5 py-1 bg-[#111827] border border-white/[0.06] rounded-md">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
            <span className="text-slate-400">PHYSICS_CORE :</span>
            <span className="text-slate-200 font-bold font-mono">ACTIVE [LOAD: {cpuEstimate}%]</span>
          </div>
          
          <div className="flex items-center gap-2 px-2.5 py-1 bg-[#111827] border border-white/[0.06] rounded-md">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
            <span className="text-slate-400">RENDER_ENGINE :</span>
            <span className="text-[#00D4FF] font-bold font-mono">60FPS [TIME: {renderTime}ms]</span>
          </div>

          <div className="flex items-center gap-2 px-2.5 py-1 bg-[#111827] border border-white/[0.06] rounded-md">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
            <span className="text-slate-400">TELEMETRY :</span>
            <span className="text-emerald-400 font-bold font-mono">LINK STABLE</span>
          </div>

          <div className="flex items-center gap-2 px-2.5 py-1 bg-[#111827] border border-white/[0.06] rounded-md">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B] animate-pulse" />
            <span className="text-slate-400 font-mono">NETWORK :</span>
            <span className="text-[#F59E0B] font-bold font-mono">SATELLITE_UPLINK</span>
          </div>
        </div>

        {/* CONTROLS */}
        <div className="flex items-center gap-3">
          <div className="text-xs font-mono font-bold tracking-widest text-[#00D4FF] bg-[#111827] px-3 py-1 border border-white/[0.06] rounded-md shadow-inner">
            {currentTime}
          </div>

          <button 
            onClick={() => setSoundOn(!soundOn)}
            className={`p-2 rounded-md border transition-all cursor-pointer ${soundOn ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-400' : 'bg-[#111827] border-white/[0.06] text-slate-500 hover:text-slate-200'}`}
            title="Toggle Web Audio Synths"
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button 
            onClick={() => setIsRecording(prev => {
              const next = !prev;
              addLog('SYSTEM', next ? 'Recording capture thread started on dynamic physics buffer.' : 'Recording thread paused. Diagnostic clip dumped.');
              synth.playBeep(next ? 660 : 440, 'sine', 0.1, 0.03);
              return next;
            })}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-[10px] uppercase font-mono border rounded-md transition-all cursor-pointer select-none ${isRecording ? 'bg-red-950/40 border-red-500/50 text-red-400 animate-pulse' : 'bg-[#111827] border-white/[0.06] text-slate-400 hover:bg-[#111827]/70'}`}
          >
            <span className={`w-2 h-2 rounded-full ${isRecording ? 'bg-red-500 animate-ping' : 'bg-slate-500'}`} />
            <span>{isRecording ? 'REC' : 'RECORD'}</span>
          </button>

          <div className="h-5 w-[1px] bg-white/[0.1] hidden sm:block" />

          <button
            onClick={() => setSimPaused(p => !p)}
            className="hidden sm:flex items-center gap-1 bg-[#111827] hover:bg-slate-800 text-slate-200 border border-white/[0.06] px-2.5 py-1.5 text-[10px] font-mono rounded-md transition-all cursor-pointer"
          >
            {simPaused ? <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
            <span>{simPaused ? 'PLAY' : 'PAUSE'}</span>
          </button>

          <button
            onClick={handleResetSimulation}
            className="hidden sm:flex items-center gap-1 bg-red-950/25 hover:bg-red-900/40 text-red-400 border border-red-500/10 hover:border-red-500/20 px-2.5 py-1.5 text-[10px] font-mono rounded-md transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>RESET</span>
          </button>

          <button
            onClick={handleExportPNG}
            className="bg-[#111827] hover:bg-slate-800 border border-white/[0.06] text-slate-200 px-3 py-1.5 text-[10px] font-mono rounded-md transition-all cursor-pointer flex items-center gap-1.5 hover:shadow-[0_0_12px_rgba(0,180,255,0.2)]"
          >
            <Download className="w-3.5 h-3.5 text-[#00D4FF]" />
            <span className="hidden md:inline">SNAPSHOT</span>
          </button>
        </div>
      </header>

      {/* MID MAIN CONTAINER GRID */}
      <div className="flex-1 flex min-h-0 relative z-10">
        
        {/* 2. LEFT CONTROL PANEL */}
        <aside className="w-[240px] bg-[#0D1117] border-r border-white/[0.08] flex flex-col overflow-y-auto shrink-0 z-30 font-mono text-slate-300 select-none custom-terminal-scroll">
          
          {/* SECTION : EMISSION CONTROL */}
          <div className="py-2.5 px-4 bg-[#111827]/40 border-b border-white/[0.03] flex items-center gap-1.5">
            <Terminal className="w-3.5 h-3.5 text-[#00D4FF]" />
            <span className="text-[10px] font-black text-[#00D4FF] tracking-[0.15em] uppercase">EMISSION CONTROL</span>
          </div>

          <div className="p-4 space-y-4 border-b border-white/[0.08]">
            {/* PARTICLE COUNT LIMIT */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-bold text-slate-400">
                <span>PARTICLE COUNT</span>
                <span className="text-white font-mono">{particleLimit} / 1000</span>
              </div>
              <input 
                type="range" 
                min="50" 
                max="1000" 
                step="25"
                value={particleLimit}
                onChange={(e) => {
                  setParticleLimit(Number(e.target.value));
                  synth.playBeep(260 + Number(e.target.value) * 0.2, 'triangle', 0.05, 0.01);
                }}
                className="w-full h-1 bg-[#111827] rounded-md appearance-none cursor-pointer accent-[#00D4FF]"
              />
            </div>

            {/* SPAWN RATE */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-bold text-slate-400">
                <span>SPAWN RATE</span>
                <span className="text-white font-mono">{spawnRate}/SEC</span>
              </div>
              <input 
                type="range" 
                min="1" 
                max="50" 
                value={spawnRate}
                onChange={(e) => {
                  setSpawnRate(Number(e.target.value));
                  synth.playBeep(300 + Number(e.target.value) * 4, 'sine', 0.04, 0.015);
                }}
                className="w-full h-1 bg-[#111827] rounded-md appearance-none cursor-pointer accent-[#00D4FF]"
              />
            </div>

            {/* SIMULATION MODE toggle */}
            <div className="space-y-1">
              <span className="text-[9px] font-bold text-slate-500 uppercase">SIMULATION MODE</span>
              <div className="flex p-0.5 bg-[#111827] rounded-md border border-white/[0.04] text-[9.5px]">
                {(['snow', 'mixed', 'balloons'] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => {
                      setSimMode(mode);
                      addLog('SYSTEM', `Core generator preset altered to [${mode.toUpperCase()}]`);
                      synth.playBeep(520, 'sine', 0.08, 0.03);
                    }}
                    className={`flex-1 text-center py-1 rounded cursor-pointer capitalize font-black transition-all ${simMode === mode ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
                  >
                    {mode === 'mixed' ? 'Mixed' : mode === 'snow' ? 'Snow' : 'Balloon'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* SECTION : PHYSICS ENGINE */}
          <div className="py-2.5 px-4 bg-[#111827]/40 border-b border-white/[0.03] flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-amber-500" />
            <span className="text-[10px] font-black text-amber-500 tracking-[0.15em] uppercase">PHYSICS ENGINE</span>
          </div>

          <div className="p-4 space-y-4 border-b border-white/[0.08]">
            {/* GRAVITY */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-bold text-slate-400">
                <span>GRAVITY SCALE</span>
                <span className="text-white font-mono">{gravity.toFixed(1)} G</span>
              </div>
              <input 
                type="range" 
                min="0.1" 
                max="3.0" 
                step="0.1"
                value={gravity}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setGravity(val);
                  addLog('PHYSICS', `Adjusted gravitation force constant payload to: ${val.toFixed(1)}G`);
                  synth.playBeep(200 + val * 60, 'sine', 0.05, 0.015);
                }}
                className="w-full h-1 bg-[#111827] rounded-md appearance-none cursor-pointer accent-amber-500"
              />
            </div>

            {/* WIND VELOCITY */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-bold text-slate-400">
                <span>WIND VELOCITY</span>
                <span className="text-white font-mono">{windX > 0 ? `+${windX.toFixed(1)}` : windX.toFixed(1)} m/s</span>
              </div>
              <input 
                type="range" 
                min="-10" 
                max="10" 
                step="0.5"
                value={windX}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setWindX(val);
                  synth.playBeep(280 + Math.abs(val) * 10, 'sine', 0.05, 0.01);
                }}
                className="w-full h-1 bg-[#111827] rounded-md appearance-none cursor-pointer accent-amber-500"
              />
            </div>

            {/* TURBULENCE */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-bold text-slate-400">
                <span>TURBULENCE</span>
                <span className="text-white font-mono">{Math.round(turbulence * 100)}%</span>
              </div>
              <input 
                type="range" 
                min="0.0" 
                max="1.0" 
                step="0.05"
                value={turbulence}
                onChange={(e) => {
                  setTurbulence(Number(e.target.value));
                  synth.playBeep(320, 'triangle', 0.03, 0.01);
                }}
                className="w-full h-1 bg-[#111827] rounded-md appearance-none cursor-pointer accent-amber-500"
              />
            </div>

            {/* BUOYANCY COEFF */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-bold text-slate-400">
                <span>BUOYANCY COEFF</span>
                <span className="text-white font-mono">{buoyancy.toFixed(1)}x</span>
              </div>
              <input 
                type="range" 
                min="0.5" 
                max="5.0" 
                step="0.1"
                value={buoyancy}
                onChange={(e) => setBuoyancy(Number(e.target.value))}
                className="w-full h-1 bg-[#111827] rounded-md appearance-none cursor-pointer accent-amber-500"
              />
            </div>

            {/* DRAG COEFFICIENT */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-bold text-slate-400">
                <span>DRAG COEFFICIENT</span>
                <span className="text-white font-mono">{drag.toFixed(2)}μ</span>
              </div>
              <input 
                type="range" 
                min="0.01" 
                max="0.5" 
                step="0.01"
                value={drag}
                onChange={(e) => setDrag(Number(e.target.value))}
                className="w-full h-1 bg-[#111827] rounded-md appearance-none cursor-pointer accent-amber-500"
              />
            </div>
          </div>

          {/* SECTION : RENDER OPTIONS */}
          <div className="py-2.5 px-4 bg-[#111827]/40 border-b border-white/[0.03] flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-emerald-500" />
            <span className="text-[10px] font-black text-emerald-500 tracking-[0.15em] uppercase">RENDER OPTIONS</span>
          </div>

          <div className="p-4 space-y-4 border-b border-white/[0.08]">
            {/* PARTICLE SIZE */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-bold text-slate-400">
                <span>PARTICLE SIZE</span>
                <span className="text-white font-mono">{particleScale.toFixed(1)}x</span>
              </div>
              <input 
                type="range" 
                min="0.5" 
                max="3.0" 
                step="0.1"
                value={particleScale}
                onChange={(e) => setParticleScale(Number(e.target.value))}
                className="w-full h-1 bg-[#111827] rounded-md appearance-none cursor-pointer accent-emerald-500"
              />
            </div>

            {/* BLEND MODE */}
            <div className="space-y-1 text-[10px]">
              <span className="text-[9px] font-bold text-slate-500 uppercase block mb-1">COMPOSITING BLEND</span>
              <select 
                value={compositeMode}
                onChange={(e) => setCompositeMode(e.target.value as any)}
                className="w-full bg-[#111827] border border-white/10 px-2.5 py-1.5 rounded text-white font-sans text-xs outline-none cursor-pointer focus:border-[#00D4FF]"
              >
                <option value="source-over">Composite Normal</option>
                <option value="screen">Specular Screen</option>
                <option value="lighter">Adsorption Add</option>
              </select>
            </div>

            {/* TRAIL LENGTH */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-bold text-slate-400">
                <span>TRAIL LENGTH</span>
                <span className="text-white font-mono">{trailLength} FRAMES</span>
              </div>
              <input 
                type="range" 
                min="0" 
                max="20" 
                value={trailLength}
                onChange={(e) => setTrailLength(Number(e.target.value))}
                className="w-full h-1 bg-[#111827] rounded-md appearance-none cursor-pointer accent-emerald-500"
              />
            </div>

            {/* OPACITY */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-bold text-slate-400">
                <span>OPACITY VALUE</span>
                <span className="text-white font-mono">{Math.round(alpha * 100)}%</span>
              </div>
              <input 
                type="range" 
                min="0.3" 
                max="1.0" 
                step="0.05"
                value={alpha}
                onChange={(e) => setAlpha(Number(e.target.value))}
                className="w-full h-1 bg-[#111827] rounded-md appearance-none cursor-pointer accent-emerald-500"
              />
            </div>
          </div>

          {/* SECTION : OVERLAYS */}
          <div className="py-2.5 px-4 bg-[#111827]/40 border-b border-white/[0.03] flex items-center gap-1.5">
            <Grid className="w-3.5 h-3.5 text-indigo-400" />
            <span className="text-[10px] font-black text-indigo-400 tracking-[0.15em] uppercase">OVERLAYS MAP</span>
          </div>

          <div className="p-4 space-y-3.5 text-xs">
            {/* TEMPERATURE MAP */}
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-400 uppercase font-mono">TEMPERATURE MAP</span>
              <button 
                onClick={() => {
                  setShowThermal(!showThermal);
                  synth.playBeep(400, 'sine', 0.05, 0.02);
                }}
                className={`relative inline-flex h-4 w-8 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 outline-none ${showThermal ? 'bg-[#00D4FF]' : 'bg-[#111827]'}`}
              >
                <span className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow ring-0 transition duration-200 ${showThermal ? 'translate-x-4' : 'translate-x-0'}`} />
              </button>
            </div>

            {/* WIND VECTOR FIELD */}
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-400 uppercase font-mono">WIND VECTOR FIELD</span>
              <button 
                onClick={() => {
                  setShowWindGrid(!showWindGrid);
                  synth.playBeep(400, 'sine', 0.05, 0.02);
                }}
                className={`relative inline-flex h-4 w-8 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 outline-none ${showWindGrid ? 'bg-[#00D4FF]' : 'bg-[#111827]'}`}
              >
                <span className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow ring-0 transition duration-200 ${showWindGrid ? 'translate-x-4' : 'translate-x-0'}`} />
              </button>
            </div>

            {/* PARTICLE VECTORS */}
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-400 uppercase font-mono">PARTICLE VECTORS</span>
              <button 
                onClick={() => {
                  setShowVectors(!showVectors);
                  synth.playBeep(400, 'sine', 0.05, 0.02);
                }}
                className={`relative inline-flex h-4 w-8 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 outline-none ${showVectors ? 'bg-[#00D4FF]' : 'bg-[#111827]'}`}
              >
                <span className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow ring-0 transition duration-200 ${showVectors ? 'translate-x-4' : 'translate-x-0'}`} />
              </button>
            </div>

            {/* GRID OVERLAY */}
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-400 uppercase font-mono">GRID INTERFACE</span>
              <button 
                onClick={() => {
                  setShowGrid(!showGrid);
                  synth.playBeep(400, 'sine', 0.05, 0.02);
                }}
                className={`relative inline-flex h-4 w-8 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 outline-none ${showGrid ? 'bg-[#00D4FF]' : 'bg-[#111827]'}`}
              >
                <span className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow ring-0 transition duration-200 ${showGrid ? 'translate-x-4' : 'translate-x-0'}`} />
              </button>
            </div>
          </div>
        </aside>

        {/* 3. CENTER CANVAS (SIMULATION ENGINE GROUND) */}
        <main className="flex-1 min-w-0 bg-[#0A0E1A] relative flex flex-col justify-between overflow-hidden">
          
          {/* Main sandbox workspace with micro vignette layer mapping */}
          <div 
            id="engine-canvas-container"
            onDoubleClick={toggleFullscreen}
            className="flex-1 relative overflow-hidden"
          >
            {/* Visual vignette overlay shading for dark luxury depth */}
            <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_40%,rgba(10,14,26,0.6)_100%)] z-20" />
            
            <canvas
              ref={canvasRef}
              onClick={handleCanvasClick}
              onMouseDown={startDragVector}
              onMouseMove={handleDragVectorMove}
              onMouseUp={applyDragVectorWind}
              onMouseLeave={() => { interactionRef.current.isMouseDown = false; }}
              onWheel={handleZoomWheel}
              className="absolute inset-0 w-full h-full block cursor-crosshair z-10"
            />

            {/* Canvas micro instruction card floating labels */}
            <div className="absolute bottom-4 left-4 pointer-events-none z-30 font-mono text-[9px] text-[#00D4FF]/80 space-y-1 bg-[#0D1117]/85 p-3 border border-white/5 rounded backdrop-blur-md">
              <div className="flex items-center gap-1.5">
                <span className="px-1 py-0.5 bg-slate-800 text-white rounded">CLICK</span>
                <span>SPAWN BURST PAYLOAD (20 NODE QUANTITIES)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="px-1 py-0.5 bg-slate-800 text-white rounded">DRAG</span>
                <span>TRIGGER LOCAL VECTOR BLAST GALE</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="px-1 py-0.5 bg-slate-800 text-white rounded">SCROLL</span>
                <span>ZOOM COCKPIT CAMERA VIEW</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="px-1 py-0.5 bg-slate-800 text-white rounded">D-CLICK</span>
                <span>TOGGLE SIMULATOR FULLSCREEN</span>
              </div>
            </div>

            {/* HUD zoom level indicators */}
            <div className="absolute top-4 left-4 pointer-events-none z-30 font-mono text-[10px] text-slate-300 flex items-center gap-2 bg-[#0D1117]/90 px-3 py-1.5 border border-white/5 rounded-md backdrop-blur-sm">
              <span className="text-slate-500">CAMERA_SCALE // </span>
              <span className="text-[#00D4FF] font-black tracking-wide font-mono">{(interactionRef.current.zoom * 100).toFixed(0)}%</span>
            </div>
          </div>
        </main>

        {/* 4. RIGHT TELEMETRY PANEL */}
        <aside className="w-[220px] bg-[#0D1117] border-l border-white/[0.08] flex flex-col overflow-y-auto shrink-0 z-30 font-mono text-slate-300 select-none custom-terminal-scroll">
          
          {/* SECTION : LIVE METRICS */}
          <div className="py-2.5 px-4 bg-[#111827]/40 border-b border-white/[0.03] flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-[#00D4FF]" />
            <span className="text-[10px] font-black text-[#00D4FF] tracking-[0.15em] uppercase">LIVE METRICS</span>
          </div>

          <div className="p-4 space-y-4 border-b border-white/[0.08] text-xs">
            {/* FPS GAUGE STATUS */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-[10px]">
                <span className="text-slate-400 font-bold uppercase">DYNAMIC FPS SPEED</span>
                <span className={`font-mono font-black ${fps >= 55 ? 'text-emerald-400' : fps >= 40 ? 'text-[#F59E0B]' : 'text-[#EF4444]'}`}>
                  {fps} HZ
                </span>
              </div>
              <div className="w-full h-1.5 bg-[#111827] rounded-full overflow-hidden border border-white/[0.04] p-[1px]">
                <div 
                  className={`h-full rounded-full transition-all duration-300 ${fps >= 55 ? 'bg-emerald-500' : fps >= 40 ? 'bg-amber-500' : 'bg-red-500'}`}
                  style={{ width: `${Math.min(100, (fps / 60) * 100)}%` }}
                />
              </div>
            </div>

            {/* PARTICLE QUANTITIES */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-[10px]">
                <span className="text-slate-400 font-bold uppercase">ACTIVE INSTANCES</span>
                <span className="text-slate-150 font-bold font-mono">{particlesCount}</span>
              </div>
              <div className="w-full h-1.5 bg-[#111827] rounded-full overflow-hidden border border-white/[0.04] p-[1px]">
                <div 
                  className="h-full bg-[#00D4FF] rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(100, (particlesCount / particleLimit) * 100)}%` }}
                />
              </div>
            </div>

            {/* SEPARATED FIELD STATS */}
            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-white/[0.04]">
              <div className="space-y-0.5">
                <span className="text-[9px] text-slate-500 font-bold block uppercase">AVG FLOW SPEED</span>
                <div className="text-sm font-black text-white font-mono flex items-baseline gap-1">
                  <span>{avgSpeed}</span>
                  <span className="text-[8px] text-slate-400 font-bold font-mono">M/S</span>
                </div>
              </div>
              <div className="space-y-0.5 text-right">
                <span className="text-[9px] text-slate-500 font-bold block uppercase">TREND ANGLE</span>
                <div className="text-xs font-mono font-black uppercase flex items-center justify-end gap-1">
                  {speedTrend === 'up' ? (
                    <span className="text-emerald-400">↑ INTENSE</span>
                  ) : (
                    <span className="text-indigo-400">↓ STABLE</span>
                  )}
                </div>
              </div>
            </div>

            {/* THERMAL POTENTIALS */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="space-y-0.5 col-span-2">
                <span className="text-[9px] text-slate-500 font-bold block uppercase">DISSIPATED KINETIC ENERGY</span>
                <div className="text-sm font-black text-[#00D4FF] font-mono flex items-baseline gap-1">
                  <span>{kineticEnergy.toLocaleString()}</span>
                  <span className="text-[8px] text-slate-400 font-bold">JOULES</span>
                </div>
              </div>
            </div>

            {/* UPTIME */}
            <div className="pt-2 border-t border-white/[0.04] flex justify-between items-center text-[9px]">
              <span className="text-slate-500 font-bold uppercase">UPTIME REGISTER</span>
              <span className="text-slate-200 font-black font-mono tracking-wider">{uptimeStr}</span>
            </div>
          </div>

          {/* SECTION : PERFORMANCE */}
          <div className="py-2.5 px-4 bg-[#111827]/40 border-b border-white/[0.03] flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-emerald-500" />
            <span className="text-[10px] font-black text-emerald-500 tracking-[0.15em] uppercase">PERFORMANCE</span>
          </div>

          <div className="p-4 space-y-4 border-b border-white/[0.08] text-xs">
            {/* SPARKLINE MINI WINDOW */}
            <div className="space-y-1.5">
              <span className="text-[9px] text-slate-500 font-bold uppercase block">FPS HISTOGRAM TIMEFRAME (60S)</span>
              <div className="h-10 w-full bg-[#111827]/60 rounded border border-white/[0.04] relative">
                <canvas 
                  id="fps-sparkline" 
                  width="180" 
                  height="40" 
                  className="w-full h-full block" 
                />
              </div>
            </div>

            <div className="space-y-2 border-t border-white/[0.04] pt-2">
              <div className="flex justify-between items-center text-[9px]">
                <span className="text-slate-500 font-bold uppercase">PROCESSOR ALLOC</span>
                <span className="text-white font-black font-mono">{cpuEstimate}%</span>
              </div>
              <div className="flex justify-between items-center text-[9px]">
                <span className="text-slate-500 font-bold uppercase">MEM SWAP ALLOC</span>
                <span className="text-white font-black font-mono">{memEstimate.toFixed(1)} MB</span>
              </div>
              <div className="flex justify-between items-center text-[9px]">
                <span className="text-slate-500 font-bold uppercase">CYCLES RESPONSE TIME</span>
                <span className="text-white font-black font-mono">{renderTime} ms</span>
              </div>
            </div>

            {/* GRADE BADGE */}
            <div className="pt-2 border-t border-white/[0.04] flex items-center justify-between">
              <span className="text-[9px] text-slate-500 font-bold uppercase">THROUGHPUT RATIO</span>
              <div className="flex items-center gap-1 bg-emerald-950/40 border border-[#10B981]/30 rounded px-2 py-0.5 text-emerald-400">
                <Award className="w-3 h-3 text-emerald-400" />
                <span className="text-[9px] font-black font-mono tracking-wider">A+ SCORE</span>
              </div>
            </div>
          </div>

          {/* SECTION : EVENT LOGGER */}
          <div className="py-2.5 px-4 bg-[#111827]/40 border-b border-white/[0.03] flex items-center gap-1.5">
            <Terminal className="w-3.5 h-3.5 text-indigo-400" />
            <span className="text-[10px] font-black text-indigo-400 tracking-[0.15em] uppercase">EVENT SECURE LOG</span>
          </div>

          <div className="flex-1 p-3 bg-[#0a0d16]/80 text-[8.5px] font-mono select-text flex flex-col justify-start min-h-0 relative">
            <div className="flex-1 overflow-y-auto space-y-2 custom-terminal-scroll max-h-[160px] text-left">
              {events.length === 0 ? (
                <div className="text-slate-600 italic">No events generated. System idling.</div>
              ) : (
                events.map((log) => (
                  <div key={log.id} className="leading-normal space-x-1.5 flex items-start">
                    <span className="text-slate-500 shrink-0 font-mono">[{log.time}]</span>
                    <span className={`px-1 py-0.5 text-[7px] border rounded uppercase select-none font-bold tracking-wider shrink-0 font-mono ${log.type === 'WARNING' ? 'text-red-400 border-red-500/20 bg-red-950/20' : log.type === 'PHYSICS' ? 'text-amber-400 border-amber-500/20 bg-amber-950/20' : 'text-[#00D4FF] border-[#00D4FF]/20 bg-[#00D4FF]/10'}`}>
                      {log.type}
                    </span>
                    <span className="text-slate-300 font-mono leading-tight">{log.message}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* 5. BOTTOM DASHBOARD STRIP (6 EQUAL COCKPIT SENSING CARDS) */}
      <footer className="h-[160px] bg-[#0D1117] border-t border-white/[0.08] grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 divide-x divide-white/[0.08] shrink-0 overflow-hidden relative z-30 font-mono text-slate-300">
        
        {/* CARD 1 — PARTICLE RATIO */}
        <div className="p-3 flex flex-col justify-between relative overflow-hidden group">
          <div className="absolute top-0 left-0 right-0 h-[2.5px] bg-[#00D4FF]" />
          <div>
            <span className="text-[9px] text-[#00D4FF] font-black uppercase tracking-wider block mb-1">PARTICLE ANALYTICS</span>
            <div className="flex justify-between text-[10px] text-slate-400 font-bold mb-1">
              <span>SNOW:{ratioSnow}%</span>
              <span>BAL:{100-ratioSnow}%</span>
            </div>
            <div className="flex h-2 w-full bg-slate-900 border border-white/[0.04] rounded-sm overflow-hidden p-[1px]">
              <div className="bg-[#00D4FF] transition-all duration-300" style={{ width: `${ratioSnow}%` }} />
              <div className="bg-rose-500 flex-1 transition-all duration-300" />
            </div>
          </div>
          <div>
            <span className="text-[8px] text-slate-500 block uppercase font-bold">TOTAL SPAWNED BULK</span>
            <span className="text-xl font-black text-white font-mono">{totalSpawned.toLocaleString()}</span>
          </div>
        </div>

        {/* CARD 2 — WIND MAP */}
        <div className="p-3 flex items-center justify-between gap-2.5 relative group">
          <div className="absolute top-0 left-0 right-0 h-[2.5px] bg-[#00D4FF]" />
          <div className="flex-1 flex flex-col justify-between h-full">
            <div>
              <span className="text-[9px] text-[#00D4FF] font-black uppercase tracking-wider block mb-1">WIND VECTOR MAP</span>
              <span className="text-[9px] block text-slate-500 font-bold uppercase">CURRENT STATUS</span>
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-mono font-bold leading-normal">
                X: <span className="text-white font-black font-mono">{windX.toFixed(1)} M/S E</span>
              </div>
              <div className="text-[10px] text-slate-400 font-mono font-bold leading-normal">
                Y: <span className="text-white font-black font-mono">0.0 M/S N</span>
              </div>
            </div>
          </div>
          <div className="w-[85px] h-[85px] shrink-0 bg-slate-900/40 rounded-full border border-white/[0.05] p-1 flex items-center justify-center relative">
            <canvas id="wind-compass" width="80" height="80" className="w-full h-full block" />
            <span className="absolute top-1 text-[7px] text-slate-500 font-bold tracking-widest font-mono">N</span>
          </div>
        </div>

        {/* CARD 3 — THERMAL PLUMES */}
        <div className="p-3 flex flex-col justify-between relative group">
          <div className="absolute top-0 left-0 right-0 h-[2.5px] bg-amber-500" />
          <div>
            <span className="text-[9px] text-amber-500 font-black uppercase tracking-wider block mb-1">THERMAL MONITOR ZONES</span>
            <span className="text-[8px] text-slate-500 uppercase font-bold block mb-1">GRADIENT GRADUATION MATRIX</span>
            <div className="h-2.5 w-full bg-gradient-to-r from-cyan-400 via-[#10B981] to-red-500 rounded-sm border border-white/[0.04]" />
            <div className="flex justify-between text-[7.5px] text-slate-500 font-bold font-mono mt-1">
              <span>0.1°C (COLD)</span>
              <span>45.0°C (HOT)</span>
            </div>
          </div>
          <div className="flex justify-between items-end border-t border-white/[0.04] pt-1.5 mt-1">
            <div className="text-left">
              <span className="text-[8px] block text-slate-500 font-mono uppercase">PLUME POINT</span>
              <span className="text-xs font-black text-white font-mono">X: 70% WIDTH</span>
            </div>
            <div className="text-right">
              <span className="text-[8px] block text-slate-500 font-mono uppercase font-bold">LIFT CONSTANT</span>
              <span className="text-xs font-black text-red-400 font-mono">1.5x HEAT</span>
            </div>
          </div>
        </div>

        {/* CARD 4 — KINETIC SPEED HISTOGRAM */}
        <div className="p-3 flex items-center justify-between gap-2.5 relative group">
          <div className="absolute top-0 left-0 right-0 h-[2.5px] bg-amber-500" />
          <div className="flex-1 flex flex-col justify-between h-full">
            <div>
              <span className="text-[9px] text-amber-500 font-black uppercase tracking-wider block mb-1">VELOCITY SPECTRUM</span>
              <span className="text-[8px] text-slate-500 font-bold uppercase block leading-normal">KINETIC COUNT DENSITY</span>
            </div>
            <div>
              <span className="text-slate-500 text-[8px] block uppercase font-mono">BUCKET GRID</span>
              <span className="text-[10px] text-white font-mono font-bold leading-normal">0 to 8 m/s</span>
            </div>
          </div>
          <div className="w-[105px] h-[85px] bg-slate-900/40 rounded border border-white/[0.05] p-1 flex items-center justify-center relative">
            <canvas id="velocity-histogram" width="100" height="80" className="w-full h-full block" />
          </div>
        </div>

        {/* CARD 5 — COLLISION COCKPIT */}
        <div className="p-3 flex items-center justify-between gap-2.5 relative group">
          <div className="absolute top-0 left-0 right-0 h-[2.5px] bg-red-500" />
          <div className="flex-1 flex flex-col justify-between h-full">
            <div>
              <span className="text-[9px] text-red-500 font-black uppercase tracking-wider block mb-1 font-mono">COLLISION GRID</span>
              <span className="text-xl font-black text-white font-mono block tracking-tight">
                {collisionEventsSec} <span className="text-[9px] text-slate-500 font-bold">EV/S</span>
              </span>
            </div>
            <div>
              <span className="text-[8px] block uppercase font-mono text-slate-500">PEAK METRIC</span>
              <span className="text-[11px] font-black text-red-400 font-mono">{peakCollisions} EVENTS</span>
            </div>
          </div>
          <div className="w-[85px] h-[80px] bg-slate-900/40 rounded border border-white/[0.05] p-1.5 flex flex-col justify-between relative shrink-0">
            <span className="text-[7px] text-slate-500 block uppercase font-black tracking-wider text-center">CONTACT RATE</span>
            <div className="h-10 w-full relative">
              <canvas id="collisions-sparkline" width="80" height="40" className="w-full h-full block" />
            </div>
          </div>
        </div>

        {/* CARD 6 — SYSTEM MATRIX STATUS */}
        <div className="p-3 flex flex-col justify-between relative group">
          <div className="absolute top-0 left-0 right-0 h-[2.5px] bg-emerald-500" />
          <div>
            <span className="text-[9.5px] text-emerald-400 font-black uppercase tracking-wider block mb-1">SENSORS COCKPIT MATRIX</span>
          </div>
          <div className="space-y-1 text-[8.5px] font-mono leading-none">
            {/* Row 1 */}
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-bold uppercase">PHYSICS</span>
              <div className="flex items-center gap-1">
                <span className="flex gap-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                </span>
                <span className="text-white font-mono ml-1 font-bold">100%</span>
              </div>
            </div>

            {/* Row 2 */}
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-bold uppercase">RENDER</span>
              <div className="flex items-center gap-1">
                <span className="flex gap-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-800" />
                </span>
                <span className="text-white font-mono ml-1 font-bold">80%</span>
              </div>
            </div>

            {/* Row 3 */}
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-bold uppercase">AUDIO</span>
              <div className="flex items-center gap-1">
                <span className="flex gap-0.5">
                  <span className={`w-1.5 h-1.5 rounded-full ${soundOn ? 'bg-emerald-500' : 'bg-slate-800'}`} />
                  <span className={`w-1.5 h-1.5 rounded-full ${soundOn ? 'bg-emerald-500' : 'bg-slate-800'}`} />
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-800" />
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-800" />
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-800" />
                </span>
                <span className="text-white font-mono ml-1 font-bold">{soundOn ? '40%' : '0%'}</span>
              </div>
            </div>

            {/* Row 4 */}
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-bold uppercase">NETWORK</span>
              <div className="flex items-center gap-1">
                <span className="flex gap-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                </span>
                <span className="text-white font-mono ml-1 font-bold">100%</span>
              </div>
            </div>
          </div>
          <div className="text-slate-500 text-[6.5px] uppercase flex justify-between tracking-wide font-black mt-1">
            <span>DIAG_CODE: OK</span>
            <span>CONN: SATELLITE_LINK</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
