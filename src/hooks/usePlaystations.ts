import { Key, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";

import { IPC } from "../../common/constants";
import { addPlaystation, removePlaystation, setPlaystations } from "../Redux/slices/playstationSlice";
import { RootState } from "../Redux/store";
import { Playstation, PlaystationType } from "../types";

export const usePlaystations = () => {
  const dispatch = useDispatch();
  const playstations = useSelector(
    (state: RootState) => state.playstation.playstations
  );

  const getAllPlaystations = useCallback(async () => {
    try {
      const rows = await window.ipcRenderer.invoke(IPC.getAllPlaystations);
      if (Array.isArray(rows)) {
        dispatch(setPlaystations(rows as Playstation[]));
      }
    } catch (error) {
      console.error("Error getting playstations:", error);
    }
  }, [dispatch]);

  const createPlaystation = useCallback(
    async (playStationType: PlaystationType) => {
      try {
        const result = await window.ipcRenderer.invoke(IPC.createPlaystation, {
          PlayStationType: playStationType,
        });
        if (result.code === 1 && result.msg && typeof result.msg === "object") {
          dispatch(addPlaystation(result.msg as Playstation));
          await getAllPlaystations();
        } else {
          console.error("Error creating PlayStation:", result.msg);
        }
      } catch (error) {
        console.error("Error creating PlayStation:", error);
      }
    },
    [dispatch, getAllPlaystations]
  );

  const reserveSession = useCallback(
    async (
      playStationID: Key | number,
      playersNumber: number,
      startTime?: string,
      endTime?: string
    ): Promise<{ ok: boolean; msg?: string }> => {
      try {
        const result = await window.ipcRenderer.invoke(IPC.Reserve, {
          PlayersNumber: playersNumber,
          PlayStationID: playStationID,
          StartTime: startTime,
          EndTime: endTime,
        });
        if (result.code === 1) {
          await getAllPlaystations();
          return { ok: true };
        }
        const msg =
          typeof result.msg === "string" ? result.msg : "تعذر بدء الجلسة";
        return { ok: false, msg };
      } catch (error) {
        console.error("[usePlaystations] Error reserving session:", error);
        return { ok: false, msg: "حدث خطأ" };
      }
    },
    [getAllPlaystations]
  );

  const endSession = useCallback(
    async (playStationID: Key | number): Promise<{ ok: boolean; msg?: string }> => {
      try {
        const result = await window.ipcRenderer.invoke(IPC.End, {
          PlayStationID: playStationID,
        });
        if (result.code === 1) {
          await getAllPlaystations();
          return { ok: true };
        }
        const msg =
          typeof result.msg === "string" ? result.msg : "تعذر إنهاء الجلسة";
        return { ok: false, msg };
      } catch (error) {
        console.error("[usePlaystations] Error reserving session:", error);
        return { ok: false, msg: "حدث خطأ" };
      }
    },
    [getAllPlaystations]
  );

  const deleteDevice = useCallback(
    async (playStationName: string, playStationID: number): Promise<{ ok: boolean; msg?: string }> => {
      try {
        const result = await window.ipcRenderer.invoke(IPC.Delete, {
          PlayStationName: playStationName,
        });
        if (result.code === 1) {
          dispatch(removePlaystation(playStationID));
          await getAllPlaystations();
          return { ok: true };
        }
        const msg =
          typeof result.msg === "string" ? result.msg : "تعذر حذف الجهاز";
        return { ok: false, msg };
      } catch (error) {
        console.error("[usePlaystations] Error reserving session:", error);
        return { ok: false, msg: "حدث خطأ" };
      }
    },
    [dispatch, getAllPlaystations]
  );

  return {
    playstations,
    getAllPlaystations,
    createPlaystation,
    reserveSession,
    endSession,
    deleteDevice,
  };
};
