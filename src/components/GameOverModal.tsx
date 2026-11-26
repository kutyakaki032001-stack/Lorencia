import React from 'react';
import { PlayerState } from '../game/types';

interface GameOverModalProps {
  player: PlayerState;
  onReviveInTown: () => void;
  onRestart: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  player,
  onReviveInTown,
  onRestart,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(12, 4, 6, 0.85)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="You Were Defeated"
        className="w-full max-w-md p-7 rounded border border-[#991b1b]/80 shadow-2xl text-center"
        style={{ backgroundColor: '#120d10' }}
      >
        <h2 className="font-display text-2xl font-bold text-[#fca5a5] mb-2">
          Fallen in the Crypt
        </h2>
        <p className="text-sm text-[#c5c0b5] mb-5">
          The undead overwhelmed you. Recover at The Town tavern and strengthen
          your gear.
        </p>

        <div className="grid grid-cols-3 gap-2 mb-6 p-3 rounded border border-[#2a1c20] bg-[#191115] font-mono-num">
          <div>
            <div className="text-[10px] uppercase text-[#94a3b8]">Level</div>
            <div className="text-sm font-bold text-[#f3ead8]">{player.level}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-[#94a3b8]">Gold</div>
            <div className="text-sm font-bold text-[#facc15]">{player.gold}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-[#94a3b8]">Slain</div>
            <div className="text-sm font-bold text-[#fca5a5]">{player.kills}</div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onReviveInTown}
            className="w-full py-2.5 text-sm font-semibold rounded border border-[#f5d592] bg-[#c89d54] text-[#110e0a] hover:bg-[#dcb167] cursor-pointer"
          >
            Revive in Town
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 text-sm font-medium rounded border border-[#323848] bg-[#161923] text-[#ece6d9] hover:border-[#c89d54] cursor-pointer"
          >
            New Character
          </button>
        </div>
      </div>
    </div>
  );
};
