import React from 'react';
import { Lock, MapPin } from 'lucide-react';
import { LOCKED_NEXT_MAP, MAPS } from '../game/catalog';
import { MapId } from '../game/types';
import { DraggableWindow } from './DraggableWindow';

interface MapModalProps {
  currentMap: MapId;
  playerLevel: number;
  onTeleport: (mapId: MapId) => void;
  onClose: () => void;
  zIndex?: number;
  onFocus?: () => void;
}

export const MapModal: React.FC<MapModalProps> = ({
  currentMap,
  playerLevel,
  onTeleport,
  onClose,
  zIndex,
  onFocus,
}) => {
  return (
    <DraggableWindow
      title="World Map — Teleport [M]"
      subtitle="Travel freely between unlocked realms at any time."
      onClose={onClose}
      widthClass="w-[min(94vw,540px)]"
      ariaLabel="World Map and Waypoints"
      zIndex={zIndex}
      onFocus={onFocus}
    >
      <div className="p-4 space-y-3">
        {MAPS.map((m) => {
          const isHere = currentMap === m.id;
          return (
            <div
              key={m.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded border border-[#2a2f3d] bg-[#151822]"
            >
              <div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#e5ba6a] shrink-0" />
                  <h3 className="text-sm font-bold text-[#f3ead8]">
                    {m.name}
                  </h3>
                </div>
                <div className="text-xs text-[#93c5fd] mt-0.5">
                  {m.subtitle} · {m.dangerLabel}
                </div>
                <p className="text-xs text-[#b5ada0] mt-1 leading-relaxed">
                  {m.description}
                </p>
              </div>

              <button
                type="button"
                disabled={isHere}
                onClick={() => {
                  onTeleport(m.id);
                  onClose();
                }}
                className={`px-4 py-1.5 text-xs font-semibold rounded border whitespace-nowrap shrink-0 ${
                  isHere
                    ? 'bg-[#1c1f29] text-[#94a3b8] border-[#2e3342] cursor-default'
                    : 'bg-[#c89d54] text-[#110e0a] border-[#f5d592] hover:bg-[#dcb167] cursor-pointer'
                }`}
              >
                {isHere ? 'Current Location' : 'Teleport'}
              </button>
            </div>
          );
        })}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded border border-[#232734] bg-[#11131b] opacity-80">
          <div>
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#94a3b8] shrink-0" />
              <h3 className="text-sm font-bold text-[#cbd5e1]">
                {LOCKED_NEXT_MAP.name}
              </h3>
            </div>
            <div className="text-xs text-[#94a3b8] mt-0.5">
              {LOCKED_NEXT_MAP.subtitle} · Your Level: {playerLevel}
            </div>
            <p className="text-xs text-[#8d877c] mt-1 leading-relaxed">
              {LOCKED_NEXT_MAP.description}
            </p>
          </div>

          <button
            type="button"
            disabled
            className="px-4 py-1.5 text-xs font-semibold rounded border border-[#2a2f3d] bg-[#171a24] text-[#64748b] cursor-not-allowed whitespace-nowrap shrink-0"
          >
            Requires Lv 10
          </button>
        </div>
      </div>
    </DraggableWindow>
  );
};
