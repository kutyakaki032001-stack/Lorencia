import React from 'react';
import { MinimapSnapshot } from '../game/types';

interface MinimapProps {
  minimap: MinimapSnapshot;
}

const SIZE = 128;

export const Minimap: React.FC<MinimapProps> = ({ minimap }) => {
  const isTown = minimap.mapId === 'town';
  const inForest =
    isTown &&
    (Math.abs(minimap.playerX) > 25.5 || Math.abs(minimap.playerZ) > 25.8);

  // Town centers on plaza until player walks toward Gate / Forest, then scrolls cleanly
  const worldToMap = (wx: number, wz: number): { x: number; y: number } => {
    const scale = SIZE / 58;
    if (isTown) {
      if (Math.abs(minimap.playerX) > 18 || Math.abs(minimap.playerZ) > 18) {
        return {
          x: SIZE / 2 + (wx - minimap.playerX) * scale,
          y: SIZE / 2 + (wz - minimap.playerZ) * scale,
        };
      }
      return {
        x: SIZE / 2 + wx * scale,
        y: SIZE / 2 + wz * scale,
      };
    }
    return {
      x: SIZE / 2 + (wx - minimap.playerX) * scale,
      y: SIZE / 2 + (wz - minimap.playerZ) * scale,
    };
  };

  const pPos = worldToMap(minimap.playerX, minimap.playerZ);
  const arrowDeg = (-minimap.playerYaw * 180) / Math.PI;
  const scale = SIZE / 58;

  return (
    <div
      className="fixed top-16 right-4 rounded border border-[#a8844a]/65 shadow-lg overflow-hidden select-none pointer-events-none"
      style={{
        width: `${SIZE}px`,
        backgroundColor: 'rgba(10, 12, 18, 0.88)',
      }}
      aria-label="Minimap"
    >
      <div className="px-2 py-1 border-b border-[#a8844a]/30 flex items-center justify-between text-[9px] font-mono-num uppercase tracking-wider text-[#e5ba6a]">
        <span>{inForest ? 'Forest' : isTown ? 'Lorencia' : 'Boneyard'}</span>
        <span className="text-[#94a3b8]">
          {Math.round(minimap.playerX)},{Math.round(minimap.playerZ)}
        </span>
      </div>

      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="block"
      >
        <defs>
          <clipPath id="minimap-clip">
            <rect x="0" y="0" width={SIZE} height={SIZE} />
          </clipPath>
        </defs>

        <g clipPath="url(#minimap-clip)">
          {isTown ? (
            <g>
              {/* Forest outer floor tint surrounding town */}
              <rect
                x={worldToMap(-90, -90).x}
                y={worldToMap(-90, -90).y}
                width={180 * scale}
                height={180 * scale}
                fill="rgba(16, 36, 24, 0.42)"
              />
              {/* Creek & Wooden Bridge */}
              <rect
                x={worldToMap(-70, 53.2).x}
                y={worldToMap(-70, 53.2).y}
                width={140 * scale}
                height={3.6 * scale}
                fill="rgba(37, 99, 235, 0.48)"
              />
              <rect
                x={worldToMap(-2.8, 52).x}
                y={worldToMap(-2.8, 52).y}
                width={5.6 * scale}
                height={6 * scale}
                fill="rgba(146, 94, 52, 0.9)"
              />
              {/* Dirt Trail */}
              <rect
                x={worldToMap(-2.4, 26).x}
                y={worldToMap(-2.4, 26).y}
                width={4.8 * scale}
                height={68 * scale}
                fill="rgba(120, 96, 70, 0.28)"
              />
              {/* Town perimeter courtyard */}
              <rect
                x={worldToMap(-26, -26).x}
                y={worldToMap(-26, -26).y}
                width={52 * scale}
                height={52 * scale}
                fill="rgba(30, 36, 50, 0.48)"
                stroke="#4b5563"
                strokeWidth="1.5"
              />
              {/* South Gate Opening indicator */}
              <rect
                x={worldToMap(-3.5, 25).x}
                y={worldToMap(-3.5, 25).y}
                width={7 * scale}
                height={2.2 * scale}
                fill="rgba(140, 108, 72, 0.9)"
              />
              {/* Tavern */}
              <rect
                x={worldToMap(-21, -6).x}
                y={worldToMap(-21, -6).y}
                width={11 * scale}
                height={12 * scale}
                fill="rgba(120, 74, 38, 0.52)"
                stroke="#8b5a2b"
                strokeWidth="1"
              />
              {/* Blacksmith */}
              <rect
                x={worldToMap(12.2, -4.6).x}
                y={worldToMap(12.2, -4.6).y}
                width={7.4 * scale}
                height={9.2 * scale}
                fill="rgba(154, 52, 18, 0.45)"
                stroke="#c2410c"
                strokeWidth="1"
              />
              {/* Center well */}
              <circle
                cx={worldToMap(0, 2).x}
                cy={worldToMap(0, 2).y}
                r={3}
                fill="#3b82f6"
                opacity={0.65}
              />
            </g>
          ) : (
            <g>
              {(minimap.floorRects ?? []).map((rect, idx) => {
                const topLeft = worldToMap(rect.x1, rect.z1);
                return (
                  <rect
                    key={idx}
                    x={topLeft.x}
                    y={topLeft.y}
                    width={(rect.x2 - rect.x1) * scale}
                    height={(rect.z2 - rect.z1) * scale}
                    fill="rgba(34, 38, 48, 0.62)"
                    stroke="#475569"
                    strokeWidth="0.9"
                  />
                );
              })}
            </g>
          )}

          {/* Entities: NPCs, Portals, Monsters */}
          {minimap.entities.map((ent) => {
            const pt = worldToMap(ent.x, ent.z);
            if (pt.x < -4 || pt.x > SIZE + 4 || pt.y < -4 || pt.y > SIZE + 4) {
              return null;
            }

            if (ent.kind === 'portal') {
              return (
                <polygon
                  key={ent.id}
                  points={`${pt.x},${pt.y - 4} ${pt.x + 4},${pt.y} ${pt.x},${pt.y + 4} ${pt.x - 4},${pt.y}`}
                  fill={isTown ? '#38bdf8' : '#34d399'}
                  stroke="#ffffff"
                  strokeWidth="0.8"
                />
              );
            }

            if (ent.kind === 'npc') {
              return (
                <g key={ent.id}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={3}
                    fill="#facc15"
                    stroke="#0f172a"
                    strokeWidth="0.8"
                  />
                  {ent.label && (
                    <text
                      x={pt.x}
                      y={pt.y - 4.5}
                      textAnchor="middle"
                      fontSize="7"
                      fill="#fef08a"
                      fontFamily="monospace"
                    >
                      {ent.label}
                    </text>
                  )}
                </g>
              );
            }

            // Monsters
            const mColor =
              ent.kind === 'ghost'
                ? '#38bdf8'
                : ent.kind === 'skeleton_archer'
                  ? '#84cc16'
                  : ent.kind === 'spider'
                    ? '#fb923c'
                    : ent.kind === 'giant_spider'
                      ? '#eab308'
                      : ent.kind === 'zombie'
                        ? '#22c55e'
                        : '#f87171';
            const mRadius = ent.kind === 'giant_spider' ? 3.4 : 2.8;
            return (
              <circle
                key={ent.id}
                cx={pt.x}
                cy={pt.y}
                r={mRadius}
                fill={mColor}
                stroke="#090a0f"
                strokeWidth="0.8"
              />
            );
          })}

          {/* Player directional chevron */}
          <g transform={`translate(${pPos.x}, ${pPos.y}) rotate(${arrowDeg})`}>
            <polygon
              points="0,-5 4,4 0,2 -4,4"
              fill="#ffffff"
              stroke="#c89d54"
              strokeWidth="1"
            />
          </g>
        </g>
      </svg>

      {/* Compact legend */}
      <div className="px-2 py-0.5 border-t border-[#262b3b] flex items-center justify-between text-[8px] text-[#94a3b8] font-mono-num">
        {isTown ? (
          <>
            <span className="text-[#facc15]">● NPC</span>
            <span className="text-[#fb923c]">● Spider</span>
            <span className="text-[#22c55e]">● Zombie</span>
            <span className="text-[#eab308]">● Giant</span>
          </>
        ) : (
          <>
            <span className="text-[#f87171]">● Skel</span>
            <span className="text-[#84cc16]">● Arch</span>
            <span className="text-[#38bdf8]">● Ghost</span>
          </>
        )}
      </div>
    </div>
  );
};
