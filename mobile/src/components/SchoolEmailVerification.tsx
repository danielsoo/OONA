import { useEffect, useRef, useState } from "react";
import { StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { validGraduationMonth, type SchoolVerificationStatus } from "@/lib/school-verification";
import { Button } from "~/components/ui";
import { ApiError, apiFetch } from "~/lib/api";
import { useLocale } from "~/lib/locale";
import { colors, radius, space, type } from "~/theme";

/**
 * Proving you study at a school with its email address (website
 * src/components/school/SchoolEmailVerification.tsx, /api/me/school-verification): say you are
 * enrolled and when you graduate, get a six-digit code at the school address, enter it.
 * `onEligibilityChange` reports the result, so an upload tagged with the school can wait for it.
 */
export function SchoolEmailVerification({
  schoolId,
  disabled = false,
  onEligibilityChange,
}: {
  schoolId: string;
  disabled?: boolean;
  onEligibilityChange?: (status: SchoolVerificationStatus | null) => void;
}) {
  const { t, locale } = useLocale();
  const callback = useRef(onEligibilityChange);
  callback.current = onEligibilityChange;
  const [status, setStatus] = useState<SchoolVerificationStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState("");
  const [month, setMonth] = useState("");
  const [enrolled, setEnrolled] = useState(false);
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const locked = busy || disabled;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setStatus(null);
    callback.current?.(null);
    apiFetch<SchoolVerificationStatus>(`/api/me/school-verification?schoolId=${encodeURIComponent(schoolId)}`, { auth: "required" })
      .then((data) => {
        if (cancelled) return;
        setStatus(data);
        setMonth(data.graduationMonth ?? "");
        callback.current?.(data);
      })
      .catch(() => !cancelled && setError("school_mail_unavailable"))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [schoolId]);

  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function act(action: "send" | "verify" | "leave") {
    if (locked) return;
    if (action === "send" && (!enrolled || !validGraduationMonth(month))) {
      setError("school_enrollment_required");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const data = await apiFetch<SchoolVerificationStatus>("/api/me/school-verification", {
        method: "POST",
        auth: "required",
        json: { action, schoolId, email: email.trim(), enrolled, graduationMonth: month, code, locale },
      });
      if (action === "send") {
        setSent(true);
        setCode("");
        setCooldown(60);
      }
      if (action === "verify") {
        setStatus(data);
        callback.current?.(data);
        setEditing(false);
        setSent(false);
        setCode("");
        setEmail("");
      }
      if (action === "leave") {
        setStatus((prev) => (prev ? { ...prev, eligible: false, reason: "school_enrollment_expired", maskedEmail: null } : null));
        callback.current?.(null);
        setEnrolled(false);
        setEditing(false);
        setSent(false);
        setCode("");
      }
    } catch (err) {
      setError(err instanceof ApiError && err.code.startsWith("school_") ? err.code : "school_mail_unavailable");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Text style={styles.muted}>{t("schoolVerification.checking")}</Text>;
  const unavailable = !status || status.reason === "school_unavailable" || status.reason === "school_review_required";

  return (
    <View style={styles.box} accessibilityLabel={t("schoolVerification.title")}>
      {status?.eligible && !editing ? (
        <>
          <Text style={styles.ok}>
            {t("schoolVerification.verified")} · {status.maskedEmail}
          </Text>
          <Text style={styles.muted}>{t("schoolVerification.validUntil", { month: status.graduationMonth ?? "" })}</Text>
          <View style={styles.row}>
            <Button
              variant="secondary"
              label={t("schoolVerification.edit")}
              disabled={locked}
              onPress={() => {
                setEditing(true);
                setEnrolled(false);
                callback.current?.(null);
              }}
            />
            <Button variant="secondary" label={t("schoolVerification.leave")} disabled={locked} onPress={() => void act("leave")} />
          </View>
        </>
      ) : (
        <>
          {status?.reason && status.reason !== "school_verification_required" ? (
            <Text style={styles.muted}>{t(`schoolVerification.${status.reason}`)}</Text>
          ) : null}
          {!unavailable ? (
            <>
              <View style={styles.switchRow}>
                <Text style={styles.label}>{t("schoolVerification.enrolled")}</Text>
                <Switch value={enrolled} onValueChange={setEnrolled} disabled={locked || sent} trackColor={{ true: colors.accent }} />
              </View>
              <Text style={styles.small}>{t("schoolVerification.graduation")}</Text>
              <TextInput
                value={month}
                onChangeText={(v) => setMonth(v.replace(/[^\d-]/g, "").slice(0, 7))}
                placeholder="YYYY-MM"
                placeholderTextColor={colors.ink4}
                keyboardType="numbers-and-punctuation"
                editable={!locked && !sent}
                style={styles.input}
              />
              <Text style={styles.small}>{t("schoolVerification.email")}</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="emailAddress"
                maxLength={254}
                editable={!locked && !sent}
                style={styles.input}
              />
              <Text style={styles.muted}>
                {t("schoolVerification.domains", { domains: status.domains.map((d) => `@${d}`).join(", ") })}
              </Text>
              <Button
                variant="secondary"
                label={cooldown > 0 ? t("schoolVerification.wait", { seconds: cooldown }) : t(sent ? "schoolVerification.resend" : "schoolVerification.send")}
                disabled={locked || cooldown > 0 || !email.trim() || !enrolled || !month}
                loading={busy && !sent}
                onPress={() => void act("send")}
              />
              {sent ? (
                <>
                  <Text style={styles.ok}>{t("schoolVerification.sent")}</Text>
                  <Text style={styles.small}>{t("schoolVerification.code")}</Text>
                  <View style={styles.row}>
                    <TextInput
                      value={code}
                      onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))}
                      keyboardType="number-pad"
                      textContentType="oneTimeCode"
                      autoComplete="one-time-code"
                      maxLength={6}
                      editable={!locked}
                      style={[styles.input, { flex: 1 }]}
                    />
                    <Button label={t("schoolVerification.verify")} disabled={locked || code.length !== 6} onPress={() => void act("verify")} />
                  </View>
                  <Text
                    style={styles.link}
                    onPress={() => {
                      setSent(false);
                      setCode("");
                    }}
                  >
                    {t("schoolVerification.changeEmail")}
                  </Text>
                </>
              ) : null}
            </>
          ) : null}
        </>
      )}
      <Text style={styles.fine}>{t("schoolVerification.disclaimer")}</Text>
      {error ? <Text style={styles.warn}>{t(`schoolVerification.${error}`)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space(3), padding: space(4), borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  row: { flexDirection: "row", gap: space(2), alignItems: "center", flexWrap: "wrap" },
  switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space(3) },
  label: { ...type.body, color: colors.ink, flex: 1 },
  small: { ...type.small, color: colors.ink2 },
  muted: { ...type.small, color: colors.ink3 },
  fine: { ...type.small, fontSize: 12, color: colors.ink4 },
  ok: { ...type.small, color: "#bfe6ff" },
  warn: { ...type.small, color: colors.gold },
  link: { ...type.small, color: colors.link },
  input: {
    ...type.body,
    color: colors.ink,
    backgroundColor: "rgba(4,17,28,0.5)",
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radius.control,
    paddingHorizontal: space(4),
    minHeight: 46,
  },
});
