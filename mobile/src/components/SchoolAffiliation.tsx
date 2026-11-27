import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { SchoolVerificationStatus } from "@/lib/school-verification";
import { SchoolEmailVerification } from "~/components/SchoolEmailVerification";
import { SchoolPicker, type PickedSchool } from "~/components/SchoolPicker";
import { apiFetch } from "~/lib/api";
import { useLocale } from "~/lib/locale";
import { colors, space, type } from "~/theme";

/** Your school, proved with its email (website src/components/school/SchoolAffiliationSettings.tsx). */
export function SchoolAffiliation({ uid }: { uid: string }) {
  const { t } = useLocale();
  const [school, setSchool] = useState<PickedSchool>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setSchool(null);
    setFailed(false);
    apiFetch<SchoolVerificationStatus>("/api/me/school-verification", { auth: "required" })
      .then((data) => {
        if (!cancelled && data.schoolId && data.schoolName) setSchool({ id: data.schoolId, name: data.schoolName });
      })
      .catch(() => !cancelled && setFailed(true))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [uid]);

  return (
    <View style={{ gap: space(3) }}>
      <Text style={styles.section}>{t("schoolVerification.title")}</Text>
      <Text style={styles.hint}>{t("schoolVerification.profileHint")}</Text>
      {loading ? (
        <Text style={styles.hint}>{t("schoolVerification.checking")}</Text>
      ) : (
        <>
          <SchoolPicker value={school} onChange={setSchool} />
          {school ? <SchoolEmailVerification key={`${uid}:${school.id}`} schoolId={school.id} /> : null}
          {failed ? <Text style={[styles.hint, { color: colors.gold }]}>{t("schoolVerification.school_mail_unavailable")}</Text> : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { ...type.h3, color: colors.ink },
  hint: { ...type.small, color: colors.ink3 },
});
