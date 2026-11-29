import Svg, { Path } from "react-native-svg";

/** The website's sign-in logos (src/components/auth/*Icon.tsx), drawn the same way in the app. */
export function GoogleIcon({ size = 19 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <Path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <Path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <Path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </Svg>
  );
}

/** Kakao's speech bubble, in the website's yellow. */
export function KakaoIcon({ size = 19 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Path
        fillRule="evenodd"
        clipRule="evenodd"
        fill="#ffe100"
        d="M10 2.5c-4.694 0-8.5 3.082-8.5 6.875 0 2.194 1.462 4.13 3.68 5.25l-.94 3.45 3.78-2.48c.63.09 1.28.14 1.98.14 4.694 0 8.5-3.082 8.5-6.875S14.694 2.5 10 2.5Z"
      />
    </Svg>
  );
}

/** Naver's N, in its green. */
export function NaverIcon({ size = 17 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Path fill="#03C75A" d="M3 3h5.2l3.8 5.7V3H17v14h-5.2L8 11.3V17H3V3Z" />
    </Svg>
  );
}
