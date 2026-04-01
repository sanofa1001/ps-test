import { memo, useCallback } from "react";
import { useNavigate } from "react-router-dom";

import { Playstation } from "../types";
import { useDeviceTimer } from "../hooks/useDeviceTimer";
import photoUrl from "../assets/photo1.jpg";

interface CardProps {
  ps: Playstation;
  onDeviceUpdated?: () => void;
}

function Card({ ps }: CardProps) {
  const navigate = useNavigate();
  const { label: timerLabel, isCountdown } = useDeviceTimer(ps.PlayStationID, !ps.IsAvailable);

  const handleCardClick = useCallback(() => {
    navigate(`/devices/${ps.PlayStationID}`);
  }, [navigate, ps.PlayStationID]);

  return (
    <div
      onClick={handleCardClick}
      className="flex w-full cursor-pointer flex-col overflow-hidden rounded-lg bg-gray-800 shadow-md transition hover:shadow-lg hover:bg-gray-700"
    >
      {/* Image Section with Timer Badge */}
      <div className="relative h-24 w-full overflow-hidden rounded-t-lg flex-shrink-0">
        <img
          src={photoUrl}
          alt={ps.PlayStationName}
          className="h-full w-full object-cover"
        />
        {/* Timer Badge - Show when device is busy */}
        {!ps.IsAvailable && (
          <div className={`absolute top-2 left-2 flex items-center gap-1 rounded-lg px-2 py-1 backdrop-blur-sm ${isCountdown ? 'bg-red-600/90' : 'bg-black/80'}`}>
            <span className="font-mono text-xs font-semibold text-white">
              {timerLabel}
            </span>
          </div>
        )}
      </div>

      {/* Text Section */}
      <div className="px-2 py-2 flex flex-col gap-0.5">
        <h3 className="text-white font-semibold text-xs truncate">
          {ps.PlayStationName}
        </h3>
        <p className="text-gray-400 text-xs truncate">
          {ps.PlayStationType}, Room {ps.PlayStationID}
        </p>
      </div>
    </div>
  );
}

export default memo(Card);
