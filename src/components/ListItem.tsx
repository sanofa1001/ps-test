import { BiShow } from "react-icons/bi";

interface ListItemProps {
  image: string;
  name: string;
  onToggleClick: () => void;
  isDanger: boolean;
}

const ListItem: React.FC<ListItemProps> = ({
  image,
  name,
  onToggleClick,
  isDanger,
}) => {
  return (
    <button
      type="button"
      onClick={onToggleClick}
      dir="ltr"
      className="group relative mx-auto flex w-full min-w-0 max-w-[340px] items-center gap-x-3 rounded-xl border border-white/10 bg-[#6a3d3d]/55 px-4 py-2.5 shadow-[0_12px_30px_rgba(0,0,0,0.18)] backdrop-blur-sm transition hover:bg-[#744242]/60"
    >
      <div className="relative h-12 w-14 shrink-0">
        <img className="h-full w-full object-contain" src={image} alt="" />
      </div>
      <p className="min-w-0 flex-1 truncate text-left text-base font-semibold text-white">
        {name}
      </p>
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition hover:scale-110 ${
          isDanger ? "bg-red-600" : "bg-green-600"
        }`}
      >
        <BiShow className="text-base text-black" />
      </div>
    </button>
  );
};

export default ListItem;
