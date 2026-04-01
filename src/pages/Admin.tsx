import { useCallback, useEffect, useRef, useState } from "react";

import { IPC } from "../../common/constants";
import Button from "../components/Button";
import Header from "../components/Header";
import Ops from "../components/Ops";
import PasswordInput from "../components/PasswordInput";
import { PageBody, PageShell } from "../components/layout/PageShell";
import PageTitle from "../components/layout/PageTitle";
import { confirmPassword } from "../functions/confirmByPass";
import { useBackup, validateBackupJson } from "../hooks/useBackup";
import { useAuth } from "../context/AuthContext";
import { usePlaystations } from "../hooks/usePlaystations";
import { notify } from "../lib/notify";
import { pricingApi } from "../services/api";
import type { PricingMatrix } from "../types";

function Admin() {
  const { busy, downloadJson, restoreFromPayload } = useBackup();
  const { updateCredentials } = useAuth();
  const { deleteDevice, playstations } = usePlaystations();
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const [adminPassword, setAdminPassword] = useState(""); // Unified password for all operations
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [deleteValue, setDeleteValue] = useState("");
  const [pricing, setPricing] = useState<PricingMatrix>({
    PS4: { single: 20, dual: 25 },
    PS5: { single: 25, dual: 30 },
  });

  const commonInputStyles =
    "w-full max-w-md rounded-lg bg-neutral-800 p-2 text-white";
  const commonButtonStyles = "w-full max-w-md rounded-md";
  const commonOpsStyles = "flex flex-col items-center gap-3 p-3";

  const loadPricing = useCallback(async () => {
    try {
      const storedPricing = await pricingApi.get();
      setPricing({
        PS4: storedPricing.PS4 ?? { single: 20, dual: 25 },
        PS5: storedPricing.PS5 ?? { single: 25, dual: 30 },
      });
    } catch {
      notify.error("تعذر تحميل الأسعار");
    }
  }, []);

  useEffect(() => {
    void loadPricing();
  }, [loadPricing]);

  const deleteOp = async (psName: string) => {
    if (!(await confirmPassword(adminPassword))) {
      notify.error("كلمة المرور غير صحيحة");
      return;
    }

    const device = playstations.find((ps) => ps.PlayStationName === psName);
    if (!device) {
      notify.error("الجهاز غير موجود");
      return;
    }

    const result = await deleteDevice(psName, device.PlayStationID);
    if (result.ok) {
      notify.success("تم حذف الجهاز");
      setDeleteValue("");
      setAdminPassword("");
    } else {
      notify.error(result.msg || "فشل حذف الجهاز");
    }
  };

  const resetOp = async () => {
    if (!(await confirmPassword(adminPassword))) {
      notify.error("كلمة المرور غير صحيحة");
      return;
    }

    const res = await window.ipcRenderer.invoke(IPC.Reset);
    if (res.code === 1) {
      notify.success("تم مسح جميع البيانات");
      setAdminPassword("");
    } else {
      notify.error("خطأ");
    }
  };

  const savePricing = async () => {
    if (!(await confirmPassword(adminPassword))) {
      notify.error("كلمة المرور غير صحيحة");
      return;
    }

    if (
      pricing.PS4.single <= 0 ||
      pricing.PS4.dual <= 0 ||
      pricing.PS5.single <= 0 ||
      pricing.PS5.dual <= 0
    ) {
      notify.error("جميع الأسعار يجب أن تكون أكبر من صفر");
      return;
    }

    try {
      const current = await pricingApi.get();
      await pricingApi.set({
        ...current,
        PS4: pricing.PS4,
        PS5: pricing.PS5,
      });
      notify.success("تم حفظ الأسعار");
      setAdminPassword("");
    } catch (error) {
      notify.error(error instanceof Error ? error.message : "خطأ");
    }
  };

  const updateCredentialsOp = async (
    username: string,
    password: string,
    confirmation: string
  ) => {
    if (password !== confirmation) {
      notify.error("كلمتا المرور غير متطابقتين");
      return;
    }

    if (!username.trim()) {
      notify.error("اسم المستخدم لا يمكن أن يكون فارغاً");
      return;
    }

    // Verify current password before allowing change
    if (!(await confirmPassword(adminPassword))) {
      notify.error("كلمة المرور الحالية غير صحيحة");
      return;
    }

    try {
      // Update in AuthContext (localStorage for current window)
      updateCredentials(username.trim(), password);
      
      // Update in electron-json-storage (for login window)
      await window.ipcRenderer.invoke(IPC.UpdataPassword, { 
        newPassword: password,
        newUsername: username.trim()
      });
      
      notify.success("تم تحديث بيانات الحساب بنجاح");
      setNewUsername("");
      setNewPassword("");
      setConfirmNewPassword("");
      setAdminPassword("");
    } catch (error) {
      notify.error("خطأ في تحديث بيانات الحساب");
    }
  };

  return (
    <PageShell>
      <Header className="shrink-0 rounded-lg">
        <PageTitle
          title="الإعدادات"
          subtitle="عدّل الإعدادات عندما لا توجد جلسات نشطة لتجنب المشاكل."
        />
      </Header>

      <PageBody>
        <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto p-3 md:p-4">
          <Ops title="أسعار التشغيل (ساعة)">
            <div className={commonOpsStyles}>
              <p className="px-2 text-center text-sm text-neutral-500">
                يُحفظ في التخزين المحلي ويُستخدم لحساب تكلفة الجلسة (فردي / رباعي).
              </p>
              <div className="grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-sm text-neutral-400">
                  PS4 فردي 
                  <input
                    type="number"
                    min={1}
                    step={1}
                    className={commonInputStyles}
                    value={pricing.PS4.single}
                    onChange={(e) =>
                      setPricing((prev) => ({
                        ...prev,
                        PS4: {
                          ...prev.PS4,
                          single: parseFloat(e.target.value) || 0,
                        },
                      }))
                    }
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm text-neutral-400">
                  PS4 رباعي 
                  <input
                    type="number"
                    min={1}
                    step={1}
                    className={commonInputStyles}
                    value={pricing.PS4.dual}
                    onChange={(e) =>
                      setPricing((prev) => ({
                        ...prev,
                        PS4: {
                          ...prev.PS4,
                          dual: parseFloat(e.target.value) || 0,
                        },
                      }))
                    }
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm text-neutral-400">
                  PS5 فردي 
                  <input
                    type="number"
                    min={1}
                    step={1}
                    className={commonInputStyles}
                    value={pricing.PS5.single}
                    onChange={(e) =>
                      setPricing((prev) => ({
                        ...prev,
                        PS5: {
                          ...prev.PS5,
                          single: parseFloat(e.target.value) || 0,
                        },
                      }))
                    }
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm text-neutral-400">
                  PS5 رباعي 
                  <input
                    type="number"
                    min={1}
                    step={1}
                    className={commonInputStyles}
                    value={pricing.PS5.dual}
                    onChange={(e) =>
                      setPricing((prev) => ({
                        ...prev,
                        PS5: {
                          ...prev.PS5,
                          dual: parseFloat(e.target.value) || 0,
                        },
                      }))
                    }
                  />
                </label>
              </div>
              <PasswordInput
                label="تأكيد بكلمة المرور"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
              />
              <Button
                className={`bg-green-700 ${commonButtonStyles}`}
                onClick={() => savePricing()}
              >
                حفظ الأسعار
              </Button>
            </div>
          </Ops>

          <Ops title="حذف جهاز">
            <div className={commonOpsStyles}>
              <input
                type="text"
                name="delete"
                placeholder="مثال: PS4-R1"
                className={commonInputStyles}
                value={deleteValue}
                onChange={(e) => setDeleteValue(e.target.value)}
              />
              <PasswordInput
                label="تأكيد بكلمة المرور"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
              />
              <Button
                className={`bg-red-700 ${commonButtonStyles}`}
                onClick={() => deleteOp(deleteValue)}
              >
                حذف
              </Button>
            </div>
          </Ops>

          <Ops title="إعدادات الحساب">
            <div className={commonOpsStyles}>
              <input
                type="text"
                placeholder="اسم المستخدم الجديد"
                className={commonInputStyles}
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
              />
              <PasswordInput
                label="كلمة المرور الجديدة"
                onChange={(e) => setNewPassword(e.target.value)}
                value={newPassword}
              />
              <PasswordInput
                label="تأكيد كلمة المرور الجديدة"
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                value={confirmNewPassword}
              />
              <PasswordInput
                label="كلمة المرور الحالية (للتأكيد)"
                onChange={(e) => setAdminPassword(e.target.value)}
                value={adminPassword}
              />
              <Button
                className={`bg-green-700 ${commonButtonStyles}`}
                onClick={() =>
                  updateCredentialsOp(
                    newUsername,
                    newPassword,
                    confirmNewPassword
                  )
                }
              >
                حفظ التعديلات
              </Button>
            </div>
          </Ops>

          <Ops title="نسخ احتياطي واستعادة">
            <div className={commonOpsStyles}>
              <div className="flex flex-col gap-2 w-full max-w-md">
                <Button
                  className="bg-blue-600 hover:bg-blue-500"
                  onClick={() => downloadJson()}
                  disabled={busy}
                >
                  {busy ? "جاري التصدير..." : "📥 تصدير نسخة احتياطية"}
                </Button>
                <input
                  ref={restoreInputRef}
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (!window.confirm("هل أنت متأكد من استعادة البيانات؟ سيتم استبدال البيانات الحالية.")) {
                      e.target.value = "";
                      return;
                    }
                    try {
                      const text = await file.text();
                      const json = JSON.parse(text);
                      if (!validateBackupJson(json)) {
                        notify.error("ملف النسخ الاحتياطي غير صالح");
                        return;
                      }
                      await restoreFromPayload(json);
                      notify.success("تم استعادة البيانات بنجاح");
                    } catch {
                      notify.error("فشل في قراءة ملف النسخ الاحتياطي");
                    } finally {
                      e.target.value = "";
                    }
                  }}
                />
                <Button
                  className="bg-amber-600 hover:bg-amber-500"
                  onClick={() => restoreInputRef.current?.click()}
                  disabled={busy}
                >
                  {busy ? "جاري الاستعادة..." : "📤 استعادة نسخة احتياطية"}
                </Button>
              </div>
            </div>
          </Ops>

          <Ops title="إعادة ضبط كامل">
            <div className={commonOpsStyles}>
              <PasswordInput
                label="تأكيد بكلمة المرور"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
              />
              <Button
                className={`bg-red-700 ${commonButtonStyles}`}
                onClick={() => resetOp()}
              >
                مسح كل شيء
              </Button>
            </div>
          </Ops>
        </div>
      </PageBody>
    </PageShell>
  );
}

export default Admin;
