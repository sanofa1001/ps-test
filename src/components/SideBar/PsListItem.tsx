import { Playstation } from "../../types";
import { useDeviceTimer } from "../../hooks/useDeviceTimer";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

interface PsListItemProps {
  ps: Playstation;
}

const PsListItem: React.FC<PsListItemProps> = ({ ps }) => {
  const indicatorColorClass = ps.IsAvailable ? "bg-green-500" : "bg-red-500";
  const { label, isCountdown } = useDeviceTimer(ps.PlayStationID, !ps.IsAvailable);
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      // Show login by navigating to root which will show login
      navigate("/");
    } else {
      navigate(`/devices/${ps.PlayStationID}`);
    }
  };

  return (
    <div onClick={handleClick}>
      <div className="flex w-full min-w-0 cursor-pointer items-center justify-between rounded-lg border border-neutral-700/50 bg-neutral-800/50 px-3 py-2 transition hover:bg-neutral-800 hover:border-neutral-600">
        {/* Content - Text on the left side (visually, in RTL layout) */}
        <div className="flex flex-col gap-y-0.5 flex-1 min-w-0">
          <p className="truncate text-sm font-semibold text-white leading-tight">
            {ps.PlayStationName}
          </p>
          <p className="truncate text-xs text-neutral-400 leading-tight">
            {`Room ${ps.PlayStationID}`}
          </p>
        </div>

        {/* Timer & Status Indicator Dot - Right side edge */}
        <div className="flex items-center gap-2 ml-2.5 shrink-0">
          {!ps.IsAvailable && (
            <span className={`font-mono text-xs font-bold px-1.5 py-0.5 rounded ${isCountdown ? 'bg-red-600/90 text-white' : 'bg-black/80 text-white'}`}>
              {label}
            </span>
          )}
          <div className={`h-3 w-3 rounded-full ${indicatorColorClass}`} />
        </div>
      </div>
    </div>
  );
};

export default PsListItem;
