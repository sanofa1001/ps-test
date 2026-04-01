import React, { useEffect, useMemo, useState } from "react";
import { AiOutlinePlus } from "react-icons/ai";
import { BsPlaystation } from "react-icons/bs";

import { usePlaystations } from "../../hooks/usePlaystations";
import AddModal from "../Modal/AddModal";
import Modal from "../Modal/Modal";

import PsListItem from "./PsListItem";

const Library: React.FC = () => {
  const { playstations, getAllPlaystations } = usePlaystations();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    void getAllPlaystations();
  }, [getAllPlaystations]);

  // FIX: Filter devices by search query (name or room number)
  const filteredPlaystations = useMemo(() => {
    if (!searchQuery.trim()) return playstations;
    
    const query = searchQuery.toLowerCase();
    return playstations.filter(ps => 
      ps.PlayStationName.toLowerCase().includes(query) ||
      ps.PlayStationID.toString().includes(query)
    );
  }, [playstations, searchQuery]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 px-2 py-2" dir="ltr">
        <div className="inline-flex items-center gap-x-2">
          <BsPlaystation className="text-neutral-400" size={20} />
          <p className="text-sm font-medium text-neutral-400" dir="rtl">
            أجهزتك
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="rounded-full p-1"
          aria-label="إضافة جهاز"
        >
          <AiOutlinePlus
            size={15}
            className="cursor-pointer text-neutral-400 transition hover:text-white"
          />
        </button>

        <Modal
          title="إضافة جهاز"
          description="اختر النوع وأدخل كلمة المرور"
          isOpen={isModalOpen}
          onChange={setIsModalOpen}
        >
          <AddModal closeModal={() => setIsModalOpen(false)} />
        </Modal>
      </div>

      {/* FIX: Add search input for filtering devices */}
      <div className="shrink-0 px-2 py-2">
        <input
          type="text"
          placeholder="بحث عن جهاز..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full rounded-lg border border-neutral-700 bg-neutral-800 px-2.5 py-1.5 text-xs text-white placeholder-neutral-500 focus:border-blue-500 focus:outline-none"
          dir="rtl"
        />
      </div>

      {/* Display filtered devices */}
      <div className="flex min-h-0 flex-1 flex-col gap-y-2 overflow-y-auto px-2 pb-2">
        {filteredPlaystations.length === 0 ? (
          <div className="text-center text-sm text-neutral-500 py-4">
            لا توجد أجهزة مطابقة
          </div>
        ) : (
          filteredPlaystations.map((ps) => (
            <PsListItem key={ps.PlayStationID} ps={ps} />
          ))
        )}
      </div>
    </div>
  );
};

export default Library;
