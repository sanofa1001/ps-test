import { useSession } from "../../hooks/getSession";

interface EndButtonProps {
  onClick?: () => void;
  id: number;
}

const EndModal: React.FC<EndButtonProps> = ({ onClick, id }) => {
  const { totalAmount, formattedDuration } = useSession(id);
  return (
    <>
      <p className="text-white text-center font-semibold text-2xl">
        تكلفة الجلسة: {totalAmount}
      </p>
      <p className="text-neutral-500 text-center font-normal text-lg">
        المدة: {formattedDuration}
      </p>
      <button
        onClick={onClick}
        id="end"
        className="btn mt-4 w-full bg-neutral-500 hover:bg-blue-600 text-white font-semibold py-2 rounded"
      >
        إنهاء الجلسة
      </button>
    </>
  );
};

export default EndModal;
