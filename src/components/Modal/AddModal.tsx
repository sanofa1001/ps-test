import Button from "../Button";

import { useState } from "react";

import PasswordInput from "../PasswordInput";

import { PlaystationType } from "../../types";

import { usePlaystations } from "../../hooks/usePlaystations";
import { confirmPassword } from "../../functions/confirmByPass";
import { notify } from "../../lib/notify";

interface AddModalProps {
  closeModal: () => void;
}
const AddModal: React.FC<AddModalProps> = ({ closeModal }) => {
  const [passValue, setPassValue] = useState("");
  const [selectedType, setSelectedType] = useState<PlaystationType>(
    PlaystationType.PS4
  );

  const { createPlaystation } = usePlaystations();

  const handleCreatePlayStation = async (password: string) => {
    if (await confirmPassword(password)) {
      try {
        await createPlaystation(selectedType);
        notify.success("تم إنشاء الجهاز بنجاح");
        closeModal();
      } catch {
        notify.error("تعذر إنشاء الجهاز");
      }
    } else {
      notify.error("كلمة المرور غير صحيحة");
    }
  };

  return (
    <div className="">
      <select
        className="app-select mb-5 bg-neutral-900"
        onChange={(e) => setSelectedType(e.target.value as PlaystationType)}
        value={selectedType}
      >
        <option disabled>نوع الجهاز</option>
        <option value={PlaystationType.PS3}>PlayStation 3</option>
        <option value={PlaystationType.PS4}>PlayStation 4</option>
        <option value={PlaystationType.PS5}>PlayStation 5</option>
      </select>
      <div className="ml-10">
        <PasswordInput
          label="تأكيد بكلمة المرور"
          value={passValue}
          onChange={(e) => setPassValue(e.target.value)}
          className="w-full items-center rounded-lg bg-neutral-900 p-2.5 text-sm text-white"
        />
      </div>
      <Button
        type="button"
        onClick={() => handleCreatePlayStation(passValue)}
        className=" mt-5 bg-gradient-to-r from-[#295E8A] via-[#2F4663] to-[#1A3A58] hover:from-[#7A1A24] hover:via-[#AC1E28] hover:to-[#AD1A29] transition-all duration-300"
      >
        إنشاء
      </Button>
    </div>
  );
};
export default AddModal;
