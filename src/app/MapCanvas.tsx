import { useEffect, useRef } from 'preact/hooks';
import { WorldMap } from '../map/WorldMap';
import type { MapCountry } from '../map/world';
import type { ThemeDefinition } from './themes';
import type { GameState, MapBubble } from '../sim/types';

export interface MapControls {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  focusCountry: (countryId: string) => void;
}

interface Props {
  state: GameState;
  selectedId: string;
  pathogenColor: string;
  theme: ThemeDefinition;
  onSelect: (country: MapCountry) => void;
  onBubble: (bubble: MapBubble) => void;
  onReady?: (controls: MapControls) => void;
}

export const MapCanvas = ({ state, selectedId, pathogenColor, theme, onSelect, onBubble, onReady }: Props) => {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<WorldMap | null>(null);
  const latest = useRef({ state, selectedId, pathogenColor, theme, onSelect, onBubble, onReady });
  latest.current = { state, selectedId, pathogenColor, theme, onSelect, onBubble, onReady };

  useEffect(() => {
    let active = true;
    if (host.current) {
      void WorldMap.mount(
        host.current,
        (country) => latest.current.onSelect(country),
        (bubble) => latest.current.onBubble(bubble),
      )
        .then((created) => {
          if (!active) created.destroy();
          else {
            map.current = created;
            const current = latest.current;
            created.update(current.state, current.selectedId, current.pathogenColor, current.theme);
            current.onReady?.({
              zoomIn: () => created.zoomIn(),
              zoomOut: () => created.zoomOut(),
              resetView: () => created.resetView(),
              focusCountry: (countryId: string) => created.focusCountry(countryId),
            });
          }
        })
        .catch((error: unknown) => console.error('World map could not be initialized', error));
    }
    return () => {
      active = false;
      map.current?.destroy();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    map.current?.update(state, selectedId, pathogenColor, theme);
  }, [state, selectedId, pathogenColor, theme]);

  return <div class="world-map-host" ref={host} />;
};
