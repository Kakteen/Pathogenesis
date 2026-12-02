import { Application, Container, Graphics } from 'pixi.js';
import { countryAt, inertLandPolygons, mapCountryById, worldCountries, type MapCountry } from './world';
import { themeById, type MapPalette, type ThemeDefinition } from '../app/themes';
import type { GameState, MapBubble } from '../sim/types';

const MAP_WIDTH = 1000;
const MAP_HEIGHT = 500;
const color = (value: string): number => Number.parseInt(value.slice(1), 16);
const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export class WorldMap {
  private readonly app = new Application();
  private readonly root = new Container();
  private readonly countriesLayer = new Container();
  private readonly detailLayer = new Graphics();
  private readonly hubLayer = new Graphics();
  private readonly routeLayer = new Graphics();
  private readonly pulseLayer = new Graphics();
  private readonly bubbleLayer = new Graphics();
  private readonly graphics = new Map<string, Graphics>();
  private host: HTMLElement;
  private state: GameState | null = null;
  private pathogenColor = '#91efbb';
  private themeKey = 'verdant';
  private theme: MapPalette = themeById('verdant').map;
  private selectedId = '';
  private zoom = 1;
  private baseScale = 1;
  private panX = 0;
  private panY = 0;
  private targetCamera: { zoom: number; panX: number; panY: number } | null = null;
  private frame = 0;
  private lastDaySeen = -1;
  private subDayProgress = 0;
  private pointers = new Map<number, { x: number; y: number }>();
  private startPoint = { x: 0, y: 0 };
  private previousPoint = { x: 0, y: 0 };
  private dragged = false;
  private pinchDistance = 0;
  private pinchWorld = { x: 0, y: 0 };
  private lastTap = 0;
  private lastTapCountry = '';
  private resizeObserver: ResizeObserver;
  private reducedMotion = false;
  private onSelect: (country: MapCountry) => void;
  private onBubble: (bubble: MapBubble) => void;

  private constructor(
    host: HTMLElement,
    onSelect: (country: MapCountry) => void,
    onBubble: (bubble: MapBubble) => void,
  ) {
    this.host = host;
    this.onSelect = onSelect;
    this.onBubble = onBubble;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
  }

  static async mount(
    host: HTMLElement,
    onSelect: (country: MapCountry) => void,
    onBubble: (bubble: MapBubble) => void,
  ): Promise<WorldMap> {
    const map = new WorldMap(host, onSelect, onBubble);
    await map.start();
    return map;
  }

  private async start(): Promise<void> {
    await this.app.init({
      resizeTo: this.host,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 1.75),
      backgroundColor: this.theme.bg,
      preference: ['webgl', 'webgpu'],
    });
    this.app.canvas.className = 'world-map-canvas';
    this.app.canvas.setAttribute('role', 'img');
    this.app.canvas.setAttribute(
      'aria-label',
      'Interactive map of the world. Drag to pan, pinch or scroll to zoom, tap a country to inspect it, or tap glowing bubbles to collect.',
    );
    this.app.canvas.style.touchAction = 'none';
    this.host.appendChild(this.app.canvas);

    this.drawBackdrop();
    this.root.addChild(
      this.detailLayer,
      this.countriesLayer,
      this.hubLayer,
      this.routeLayer,
      this.pulseLayer,
      this.bubbleLayer,
    );
    this.app.stage.addChild(this.root);
    this.app.stage.eventMode = 'none';
    this.drawCountries();
    this.resize();

    this.app.canvas.addEventListener('pointerdown', this.pointerDown);
    this.app.canvas.addEventListener('pointermove', this.pointerMove);
    this.app.canvas.addEventListener('pointerup', this.pointerUp);
    this.app.canvas.addEventListener('pointercancel', this.pointerCancel);
    this.app.canvas.addEventListener('wheel', this.wheel, { passive: false });
    this.app.canvas.addEventListener('contextmenu', this.preventContext);
    this.app.ticker.maxFPS = 60;
    this.app.ticker.add(this.animate);
  }

  update(
    state: GameState,
    selectedId: string,
    pathogenColor: string,
    theme: ThemeDefinition = themeById('verdant'),
  ): void {
    const dayChanged = state.day !== this.lastDaySeen;
    if (dayChanged) {
      this.lastDaySeen = state.day;
      this.subDayProgress = 0;
    }
    if (theme.cacheKey !== this.themeKey) {
      this.themeKey = theme.cacheKey;
      this.theme = theme.map;
      if (this.app.renderer) {
        this.app.renderer.background.color = this.theme.bg;
      }
      this.drawBackdrop();
    }
    this.state = state;
    this.selectedId = selectedId;
    this.pathogenColor = pathogenColor;
    const infectionColor = color(pathogenColor);

    this.hubLayer.clear();

    for (const country of worldCountries) {
      const graphics = this.graphics.get(country.id);
      const data = state.countries[country.id];
      if (!graphics || !data) continue;
      graphics.clear();

      const deathRatio = data.deaths / Math.max(1, data.population);
      let fill = this.theme.healthyLand;
      if (data.awareness > 6 && data.infected < 0.0001 && deathRatio < 0.001) {
        fill = mixColor(this.theme.healthyLand, this.theme.awareTint, Math.min(1, data.awareness / 85));
      }
      if (data.infected > 0.0001) {
        fill = mixColor(this.theme.infectedBase, infectionColor, 0.2 + Math.min(0.78, Math.pow(data.infected, 0.6) * 0.82));
      }
      if (deathRatio > 0.02) {
        fill = mixColor(fill, this.theme.deadLand, Math.min(0.88, deathRatio * 1.15));
      }

      const strokeColor = data.collapsed
        ? this.theme.borderCollapsed
        : data.bordersClosed
          ? this.theme.borderClosed
          : this.theme.border;

      for (const polygon of country.polygons) {
        const outer = polygon[0];
        if (outer && outer.length >= 6) graphics.poly(outer).fill({ color: fill });
        for (const ring of polygon) {
          if (ring.length >= 6) {
            graphics.poly(ring).stroke({ color: strokeColor, alpha: data.bordersClosed ? 0.78 : 0.62, width: 0.75 });
          }
        }
      }

      if (country.id === selectedId) {
        for (const polygon of country.polygons) {
          const outer = polygon[0];
          if (outer && outer.length >= 6) {
            graphics.poly(outer).stroke({ color: this.theme.selectedStroke, alpha: 0.96, width: 2.1 / Math.max(0.8, Math.sqrt(this.zoom)) });
          }
        }
      }

      // Subtle hub indicators for major airports / seaports when zoomed in or selected
      if (this.zoom >= 1.35 || country.id === selectedId) {
        const [cx, cy] = country.center;
        if (data.hasAirport) {
          this.hubLayer
            .circle(cx - 2.6, cy, 1.25)
            .fill({ color: data.airportsClosed ? this.theme.hubClosed : this.theme.airportOpen, alpha: 0.85 });
        }
        if (data.hasSeaport) {
          this.hubLayer
            .rect(cx + 1.4, cy - 1.1, 2.2, 2.2)
            .fill({ color: data.seaportsClosed ? this.theme.hubClosed : this.theme.seaportOpen, alpha: 0.85 });
        }
      }
    }
    this.drawSignals();
  }

  zoomIn(): void {
    this.setTargetZoom(clamp(this.zoom * 1.45, 0.75, 5.2));
  }

  zoomOut(): void {
    this.setTargetZoom(clamp(this.zoom / 1.45, 0.75, 5.2));
  }

  resetView(): void {
    this.targetCamera = { zoom: 1, panX: 0, panY: 0 };
    if (this.reducedMotion) {
      this.zoom = 1;
      this.panX = 0;
      this.panY = 0;
      this.targetCamera = null;
      this.applyCamera();
    }
  }

  focusCountry(countryId: string): void {
    const country = mapCountryById(countryId);
    if (country) this.zoomTo(country);
  }

  private setTargetZoom(nextZoom: number): void {
    const center = { x: this.app.screen.width / 2, y: this.app.screen.height / 2 };
    const world = this.worldPoint(center);
    const scale = this.baseScale * nextZoom;
    const panX = center.x - world.x * scale - (this.app.screen.width - MAP_WIDTH * scale) / 2;
    const panY = center.y - world.y * scale - (this.app.screen.height - MAP_HEIGHT * scale) / 2;
    if (this.reducedMotion) {
      this.zoom = nextZoom;
      this.panX = panX;
      this.panY = panY;
      this.targetCamera = null;
      this.applyCamera();
    } else {
      this.targetCamera = { zoom: nextZoom, panX, panY };
    }
  }

  destroy(): void {
    this.resizeObserver.disconnect();
    this.app.canvas.removeEventListener('pointerdown', this.pointerDown);
    this.app.canvas.removeEventListener('pointermove', this.pointerMove);
    this.app.canvas.removeEventListener('pointerup', this.pointerUp);
    this.app.canvas.removeEventListener('pointercancel', this.pointerCancel);
    this.app.canvas.removeEventListener('wheel', this.wheel);
    this.app.canvas.removeEventListener('contextmenu', this.preventContext);
    this.app.destroy(true, { children: true });
  }

  private drawBackdrop(): void {
    this.detailLayer.clear();
    this.detailLayer.rect(0, 0, MAP_WIDTH, MAP_HEIGHT).fill(this.theme.ocean);
    for (let longitude = 0; longitude <= MAP_WIDTH; longitude += 100) {
      this.detailLayer
        .moveTo(longitude, 8)
        .lineTo(longitude, MAP_HEIGHT - 8)
        .stroke({ color: this.theme.grid, alpha: longitude === MAP_WIDTH / 2 ? 0.2 : 0.08, width: 0.65 });
    }
    for (let latitude = 0; latitude <= MAP_HEIGHT; latitude += 62.5) {
      this.detailLayer
        .moveTo(8, latitude)
        .lineTo(MAP_WIDTH - 8, latitude)
        .stroke({ color: this.theme.grid, alpha: 0.09, width: 0.65 });
    }
    for (const polygons of inertLandPolygons) {
      for (const polygon of polygons) {
        const outer = polygon[0];
        if (outer && outer.length >= 6) {
          this.detailLayer.poly(outer).fill({ color: this.theme.inertLand, alpha: 0.72 });
          this.detailLayer.poly(outer).stroke({ color: this.theme.inertStroke, alpha: 0.45, width: 0.6 });
        }
      }
    }
    for (const [x, y, radius] of [
      [48, 62, 24],
      [948, 425, 33],
      [540, 36, 11],
      [210, 448, 17],
    ] as const) {
      this.detailLayer.circle(x, y, radius).stroke({ color: this.theme.decorRing, alpha: 0.18, width: 0.8 });
      this.detailLayer.circle(x, y, radius * 0.7).stroke({ color: this.theme.decorRing, alpha: 0.1, width: 0.6 });
    }
  }

  private drawCountries(): void {
    for (const country of worldCountries) {
      const graphics = new Graphics();
      graphics.eventMode = 'none';
      graphics.cullable = true;
      this.graphics.set(country.id, graphics);
      this.countriesLayer.addChild(graphics);
    }
  }

  private bubbleWorldPos(bubble: MapBubble): [number, number] | null {
    const country = mapCountryById(bubble.countryId);
    if (!country) return null;
    return [country.center[0] + bubble.offsetX, country.center[1] + bubble.offsetY];
  }

  private drawSignals(): void {
    if (!this.state) return;
    this.routeLayer.clear();
    this.pulseLayer.clear();
    this.bubbleLayer.clear();

    const infColor = color(this.pathogenColor);

    // Smooth animated air and sea routes from simulation
    for (const route of this.state.activeRoutes) {
      const from = mapCountryById(route.fromId);
      const to = mapCountryById(route.toId);
      if (!from || !to) continue;
      const [x1, y1] = from.center;
      const [x2, y2] = to.center;
      const elapsed = this.state.day + this.subDayProgress - route.startDay;
      const t = clamp(elapsed / Math.max(1, route.durationDays), 0, 1);

      const mx = (x1 + x2) / 2;
      const arcLift = route.kind === 'air' ? Math.max(16, Math.hypot(x2 - x1, y2 - y1) * 0.16) : Math.max(6, Math.hypot(x2 - x1, y2 - y1) * 0.05);
      const my = (y1 + y2) / 2 - arcLift;
      const routeColor = route.infected ? infColor : this.theme.neutralRoute;

      this.routeLayer
        .moveTo(x1, y1)
        .quadraticCurveTo(mx, my, x2, y2)
        .stroke({ color: routeColor, alpha: route.infected ? 0.34 : 0.15, width: route.kind === 'air' ? 1.05 : 0.8 });

      const inv = 1 - t;
      const px = inv * inv * x1 + 2 * inv * t * mx + t * t * x2;
      const py = inv * inv * y1 + 2 * inv * t * my + t * t * y2;

      if (route.kind === 'air') {
        this.routeLayer.circle(px, py, route.infected ? 2.4 : 1.7).fill({ color: routeColor, alpha: 0.9 });
      } else {
        this.routeLayer.rect(px - 1.8, py - 1.8, 3.6, 3.6).fill({ color: route.infected ? 0xffa66b : this.theme.seaportOpen, alpha: 0.88 });
      }
    }

    // Pulse rings on infected countries & research pulses on cure labs
    for (const country of worldCountries) {
      const data = this.state.countries[country.id];
      if (!data) continue;
      if (data.infected > 0.02 && (this.frame + Number(country.id)) % 4 === 0) {
        const radius = 3.2 + ((this.frame + Number(country.id) * 3) % 20) * 0.45;
        this.pulseLayer
          .circle(country.center[0], country.center[1], radius)
          .stroke({ color: infColor, alpha: 0.24, width: 0.75 });
      }
      if (data.cureContribution > 0.003 && (this.frame + Number(country.id)) % 6 === 0) {
        const radius = 2.8 + ((this.frame + Number(country.id) * 5) % 16) * 0.42;
        this.pulseLayer
          .circle(country.center[0], country.center[1], radius)
          .stroke({ color: this.theme.curePulse, alpha: 0.3, width: 0.8 });
      }
    }

    // Selected country pulse in Patient Zero picker mode
    if (this.state.status === 'picking' && this.selectedId) {
      const selected = mapCountryById(this.selectedId);
      if (selected) {
        const pulse = 7 + Math.sin(this.frame * 0.14) * 2;
        this.pulseLayer
          .circle(selected.center[0], selected.center[1], pulse)
          .stroke({ color: infColor, alpha: 0.85, width: 1.4 });
      }
    }

    // Tappable floating Bio / DNA / Cure bubbles
    const invZoom = 1 / Math.max(0.85, Math.sqrt(this.zoom));
    for (const bubble of this.state.bubbles) {
      const pos = this.bubbleWorldPos(bubble);
      if (!pos) continue;
      const [bx, by] = pos;
      const pulse = 1 + Math.sin(this.frame * 0.16 + bx) * 0.12;
      const fill = bubble.kind === 'bio' ? 0xff705c : bubble.kind === 'cure' ? 0x5cc4ff : 0xb896ff;
      const halo = bubble.kind === 'bio' ? 0xff9f80 : bubble.kind === 'cure' ? 0x99deff : 0xdcc7ff;

      this.bubbleLayer.circle(bx, by, 10.5 * invZoom * pulse).fill({ color: fill, alpha: 0.22 });
      this.bubbleLayer.circle(bx, by, 8.2 * invZoom * pulse).stroke({ color: halo, alpha: 0.85, width: 1.2 * invZoom });
      this.bubbleLayer.circle(bx, by, 5.2 * invZoom).fill({ color: fill, alpha: 0.95 });
      this.bubbleLayer.circle(bx - 1.4 * invZoom, by - 1.4 * invZoom, 1.5 * invZoom).fill({ color: 0xffffff, alpha: 0.75 });
    }
  }

  private resize(): void {
    if (!this.app.renderer) return;
    const width = this.app.screen.width;
    const height = this.app.screen.height;
    this.baseScale = Math.min(width / MAP_WIDTH, height / MAP_HEIGHT) * 1.03;
    this.zoom = clamp(this.zoom, 0.75, 5.2);
    this.applyCamera();
  }

  private applyCamera(): void {
    const scale = this.baseScale * this.zoom;
    this.root.scale.set(scale);
    this.root.position.set(
      (this.app.screen.width - MAP_WIDTH * scale) / 2 + this.panX,
      (this.app.screen.height - MAP_HEIGHT * scale) / 2 + this.panY,
    );
  }

  private point(event: PointerEvent | WheelEvent): { x: number; y: number } {
    const bounds = this.app.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - bounds.left) * this.app.screen.width) / bounds.width,
      y: ((event.clientY - bounds.top) * this.app.screen.height) / bounds.height,
    };
  }

  private worldPoint(point: { x: number; y: number }): { x: number; y: number } {
    const scale = this.baseScale * this.zoom;
    return {
      x: (point.x - this.root.position.x) / scale,
      y: (point.y - this.root.position.y) / scale,
    };
  }

  private screenPoint(worldX: number, worldY: number): { x: number; y: number } {
    const scale = this.baseScale * this.zoom;
    return {
      x: worldX * scale + this.root.position.x,
      y: worldY * scale + this.root.position.y,
    };
  }

  private hitBubble(screenPt: { x: number; y: number }): MapBubble | undefined {
    if (!this.state) return undefined;
    for (let i = this.state.bubbles.length - 1; i >= 0; i -= 1) {
      const bubble = this.state.bubbles[i]!;
      const pos = this.bubbleWorldPos(bubble);
      if (!pos) continue;
      const s = this.screenPoint(pos[0], pos[1]);
      if (Math.hypot(screenPt.x - s.x, screenPt.y - s.y) <= 26) {
        return bubble;
      }
    }
    return undefined;
  }

  private pointerDown = (event: PointerEvent): void => {
    event.preventDefault();
    this.targetCamera = null;
    this.app.canvas.setPointerCapture(event.pointerId);
    const point = this.point(event);
    this.pointers.set(event.pointerId, point);
    this.startPoint = point;
    this.previousPoint = point;
    this.dragged = false;
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      if (a && b) {
        const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        this.pinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
        this.pinchWorld = this.worldPoint(midpoint);
      }
    }
  };

  private pointerMove = (event: PointerEvent): void => {
    if (!this.pointers.has(event.pointerId)) return;
    const point = this.point(event);
    this.pointers.set(event.pointerId, point);
    if (this.pointers.size >= 2) {
      const [a, b] = [...this.pointers.values()];
      if (!a || !b || this.pinchDistance < 1) return;
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      this.zoom = clamp(this.zoom * (distance / this.pinchDistance), 0.75, 5.2);
      this.pinchDistance = distance;
      const midpointX = (a.x + b.x) / 2;
      const midpointY = (a.y + b.y) / 2;
      const scale = this.baseScale * this.zoom;
      this.panX = midpointX - this.pinchWorld.x * scale - (this.app.screen.width - MAP_WIDTH * scale) / 2;
      this.panY = midpointY - this.pinchWorld.y * scale - (this.app.screen.height - MAP_HEIGHT * scale) / 2;
      this.dragged = true;
      this.applyCamera();
      return;
    }
    if (Math.hypot(point.x - this.startPoint.x, point.y - this.startPoint.y) > 6) this.dragged = true;
    if (this.dragged) {
      this.panX += point.x - this.previousPoint.x;
      this.panY += point.y - this.previousPoint.y;
      this.applyCamera();
    }
    this.previousPoint = point;
  };

  private pointerUp = (event: PointerEvent): void => {
    const point = this.point(event);
    const wasPinching = this.pointers.size > 1;
    this.pointers.delete(event.pointerId);
    if (!wasPinching && !this.dragged && this.pointers.size === 0) {
      const bubble = this.hitBubble(point);
      if (bubble) {
        this.onBubble(bubble);
      } else {
        const world = this.worldPoint(point);
        const country = countryAt(world.x, world.y);
        if (country) {
          this.onSelect(country);
          const now = performance.now();
          if (this.lastTapCountry === country.id && now - this.lastTap < 360) this.zoomTo(country);
          this.lastTap = now;
          this.lastTapCountry = country.id;
        }
      }
    }
    if (this.pointers.size === 0) this.pinchDistance = 0;
  };

  private pointerCancel = (event: PointerEvent): void => {
    this.pointers.delete(event.pointerId);
    this.pinchDistance = 0;
  };
  private preventContext = (event: Event): void => event.preventDefault();

  private wheel = (event: WheelEvent): void => {
    event.preventDefault();
    this.targetCamera = null;
    const point = this.point(event);
    const world = this.worldPoint(point);
    this.zoom = clamp(this.zoom * Math.exp(-event.deltaY * 0.0012), 0.75, 5.2);
    const scale = this.baseScale * this.zoom;
    this.panX = point.x - world.x * scale - (this.app.screen.width - MAP_WIDTH * scale) / 2;
    this.panY = point.y - world.y * scale - (this.app.screen.height - MAP_HEIGHT * scale) / 2;
    this.applyCamera();
  };

  private zoomTo(country: MapCountry): void {
    const targetZoom = clamp(Math.max(1.85, this.zoom * 1.35), 1.4, 4.2);
    const nextScale = this.baseScale * targetZoom;
    const panX = this.app.screen.width / 2 - country.center[0] * nextScale - (this.app.screen.width - MAP_WIDTH * nextScale) / 2;
    const panY = this.app.screen.height / 2 - country.center[1] * nextScale - (this.app.screen.height - MAP_HEIGHT * nextScale) / 2;
    if (this.reducedMotion) {
      this.zoom = targetZoom;
      this.panX = panX;
      this.panY = panY;
      this.targetCamera = null;
      this.applyCamera();
    } else {
      this.targetCamera = { zoom: targetZoom, panX, panY };
    }
  }

  private animate = (): void => {
    this.frame += 1;
    if (this.state && this.state.status === 'running' && this.state.speed > 0) {
      this.subDayProgress = Math.min(0.95, this.subDayProgress + (this.state.speed / 60));
    }
    if (this.targetCamera) {
      this.zoom += (this.targetCamera.zoom - this.zoom) * 0.22;
      this.panX += (this.targetCamera.panX - this.panX) * 0.22;
      this.panY += (this.targetCamera.panY - this.panY) * 0.22;
      if (
        Math.abs(this.targetCamera.zoom - this.zoom) < 0.005 &&
        Math.abs(this.targetCamera.panX - this.panX) < 0.4 &&
        Math.abs(this.targetCamera.panY - this.panY) < 0.4
      ) {
        this.zoom = this.targetCamera.zoom;
        this.panX = this.targetCamera.panX;
        this.panY = this.targetCamera.panY;
        this.targetCamera = null;
      }
      this.applyCamera();
    }
    if (this.frame % 2 === 0) this.drawSignals();
  };
}

const mixColor = (start: number, end: number, amount: number): number => {
  const t = clamp(amount, 0, 1);
  const r = Math.round(((start >> 16) & 255) * (1 - t) + ((end >> 16) & 255) * t);
  const g = Math.round(((start >> 8) & 255) * (1 - t) + ((end >> 8) & 255) * t);
  const b = Math.round((start & 255) * (1 - t) + (end & 255) * t);
  return (r << 16) | (g << 8) | b;
};
