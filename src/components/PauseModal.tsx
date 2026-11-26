import React from 'react';
import { GameOptions, PlayerState } from '../game/types';
import { DraggableWindow } from './DraggableWindow';

interface PauseModalProps {
  player: PlayerState;
  options: GameOptions;
  onUpdateOptions: (next: Partial<GameOptions>) => void;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  player,
  options,
  onUpdateOptions,
  onResume,
  onRestart,
  onTitle,
}) => {
  return (
    <DraggableWindow
      title="Game Paused"
      subtitle={`${player.name} · Level ${player.level} · ${player.gold} Gold · ${player.kills} Slain`}
      onClose={onResume}
      widthClass="w-[min(92vw,420px)]"
      ariaLabel="Game Paused"
    >
      <div className="p-5 space-y-5">
        <div className="space-y-3 p-3.5 rounded border border-[#262b38] bg-[#141720]">
          <div>
            <div className="flex justify-between text-xs text-[#ece6d9] mb-1">
              <span>Mouse Sensitivity</span>
              <span className="font-mono-num text-[#e5ba6a]">
                {options.mouseSensitivity.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              aria-label="Mouse Sensitivity"
              min={0.3}
              max={2.5}
              step={0.05}
              value={options.mouseSensitivity}
              onChange={(e) =>
                onUpdateOptions({
                  mouseSensitivity: parseFloat(e.target.value),
                })
              }
              className="w-full accent-[#d6a856] cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-[#ece6d9] mb-1">
              <span>Field of View (FOV)</span>
              <span className="font-mono-num text-[#e5ba6a]">
                {Math.round(options.fov)}°
              </span>
            </div>
            <input
              type="range"
              aria-label="Field of View"
              min={55}
              max={95}
              step={1}
              value={options.fov}
              onChange={(e) =>
                onUpdateOptions({ fov: parseInt(e.target.value, 10) })
              }
              className="w-full accent-[#d6a856] cursor-pointer"
            />
          </div>

          <div>
            <div className="text-xs text-[#ece6d9] mb-1.5">Camera View</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdateOptions({ cameraMode: 'fps' })}
                className={`py-1.5 px-2.5 rounded border text-xs font-semibold cursor-pointer ${
                  options.cameraMode === 'fps'
                    ? 'border-[#e5ba6a] bg-[#262014] text-[#fef08a]'
                    : 'border-[#2c3140] bg-[#12151f] text-[#b5ada0] hover:border-[#646c80]'
                }`}
              >
                First-Person
              </button>
              <button
                type="button"
                onClick={() => onUpdateOptions({ cameraMode: 'iso' })}
                className={`py-1.5 px-2.5 rounded border text-xs font-semibold cursor-pointer ${
                  options.cameraMode === 'iso'
                    ? 'border-[#e5ba6a] bg-[#262014] text-[#fef08a]'
                    : 'border-[#2c3140] bg-[#12151f] text-[#b5ada0] hover:border-[#646c80]'
                }`}
              >
                Isometric
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 text-sm font-semibold rounded border border-[#f5d592] bg-[#c89d54] text-[#110e0a] hover:bg-[#dcb167] cursor-pointer"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 text-sm font-medium rounded border border-[#323848] bg-[#161923] text-[#ece6d9] hover:border-[#c89d54] cursor-pointer"
          >
            Restart Journey
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2.5 text-sm font-medium rounded border border-[#262b38] bg-[#12141c] text-[#b5ada0] hover:text-white cursor-pointer"
          >
            Main Menu
          </button>
        </div>
      </div>
    </DraggableWindow>
  );
};
