import type { Locale } from "@/i18n";

/**
 * App-only strings that the website's dictionaries (src/i18n) do not have yet.
 * Move an entry into src/i18n/messages.ts once the website needs it too.
 */
const appCopy = {
  promoTrimStart: {
    en: "Promo clip start (seconds), up to 120 seconds are used",
    ko: "쇼츠 시작 지점(초), 최대 120초까지 사용돼요",
    ja: "ショートの開始位置（秒）、最大120秒まで使用されます",
  },
  block: { en: "Block", ko: "차단", ja: "ブロック" },
  blockConfirm: {
    en: "Block this person? They can't message you, and you won't see each other in messages.",
    ko: "이 사람을 차단할까요? 차단하면 서로 메시지를 주고받을 수 없어요.",
    ja: "この人をブロックしますか？ブロックするとメッセージのやり取りができなくなります。",
  },
  blocked: { en: "Blocked.", ko: "차단했어요.", ja: "ブロックしました。" },
  changePhoto: { en: "Change photo", ko: "사진 바꾸기", ja: "写真を変更" },
  myProfile: { en: "My profile", ko: "내 프로필", ja: "マイプロフィール" },
  signOut: { en: "Sign out", ko: "로그아웃", ja: "ログアウト" },
  share: { en: "Share", ko: "공유", ja: "共有" },
  filterAll: { en: "All", ko: "전체", ja: "すべて" },
  filterWorks: { en: "Works", ko: "작품", ja: "作品" },
  filterSystem: { en: "System", ko: "시스템", ja: "システム" },
  openSchoolsSpace: { en: "Open the schools space on the website", ko: "웹사이트에서 학교 우주 보기", ja: "ウェブサイトで学校の宇宙を見る" },
  planetMapsCredit: {
    en: "Planet maps: Solar System Scope, CC BY 4.0, from NASA data",
    ko: "행성 지도: Solar System Scope, CC BY 4.0, NASA 자료 기반",
    ja: "惑星マップ: Solar System Scope、CC BY 4.0、NASAのデータに基づく",
  },
  profileAbout: { en: "About", ko: "소개", ja: "プロフィール" },
  handleLabel: { en: "Handle (@id), set once", ko: "아이디(@handle), 한 번만 정할 수 있어요", ja: "ID（@handle）、一度だけ設定できます" },
  depositRequired: {
    en: "Uploading needs the uploader deposit to be completed first. Please complete it on the OONA website, then try again.",
    ko: "업로드하려면 먼저 업로더 보증금을 완료해야 해요. OONA 웹사이트에서 완료한 뒤 다시 시도해 주세요.",
    ja: "アップロードするには、先に投稿者の保証金の手続きを完了する必要があります。OONAのウェブサイトで完了してから、もう一度お試しください。",
  },
} satisfies Record<string, Record<Locale, string>>;

export type AppCopyKey = keyof typeof appCopy;

export function appText(locale: Locale, key: AppCopyKey): string {
  return appCopy[key][locale];
}
