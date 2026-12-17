import "~/styles/globals.css";
import "~/utils/i18n";

import type { NextPage } from "next";
import type { AppProps, AppType } from "next/app";
import type { ReactElement, ReactNode } from "react";
import { Plus_Jakarta_Sans, Vazirmatn } from "next/font/google";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import posthog from "posthog-js";
import { PostHogProvider } from "posthog-js/react";

import { env } from "@kan/shared/env";

import { ApiUnavailableBanner } from "~/components/ApiUnavailableBanner";
import { env as appEnv } from "~/env";
import { FontSizeProvider } from "~/providers/font-size";
import { KeyboardShortcutProvider } from "~/providers/keyboard-shortcuts";
import { LinguiProviderWrapper } from "~/providers/lingui";
import { ModalProvider } from "~/providers/modal";
import { PopupProvider } from "~/providers/popup";

const queryClient = new QueryClient();

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jakarta",
});

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  display: "swap",
  variable: "--font-vazirmatn",
});

export type NextPageWithLayout<P = object, IP = P> = NextPage<P, IP> & {
  getLayout?: (page: ReactElement) => ReactNode;
};

type AppPropsWithLayout = AppProps & {
  Component: NextPageWithLayout;
};

const MyApp: AppType = ({ Component, pageProps }: AppPropsWithLayout) => {
  const posthogKey = env("NEXT_PUBLIC_POSTHOG_KEY");

  // Initialised during render rather than in an effect: React runs child
  // effects first, so the dashboard's identify call would otherwise be lost.
  if (typeof window !== "undefined" && posthogKey && !posthog.__loaded) {
    posthog.init(posthogKey, {
      api_host: env("NEXT_PUBLIC_POSTHOG_HOST"),
      person_profiles: "identified_only",
      defaults: "2025-05-24",
      // Cancelled requests (e.g. a refetch replacing one still in flight)
      // reject with AbortError; they aren't errors.
      before_send: (event) =>
        event.event === "$exception" &&
        (
          event.properties.$exception_list as
            { type?: string; value?: string }[] | undefined
        )?.some(
          (e) => e.type === "AbortError" || e.value?.startsWith("AbortError"),
        )
          ? null
          : event,
      loaded: (posthog) => {
        if (appEnv.NODE_ENV === "development") posthog.debug();
      },
    });
  }

  const getLayout = Component.getLayout ?? ((page) => page);

  return (
    <>
      <style jsx global>{`
        :root {
          --font-jakarta: ${jakarta.style.fontFamily};
          --font-sans: var(--font-jakarta);
        }
        :root[dir="rtl"],
        [dir="rtl"],
        [lang="fa"] {
          --font-sans:
            ${vazirmatn.style.fontFamily}, ${jakarta.style.fontFamily};
        }
        html {
          font-family: var(--font-sans);
        }
        body {
          position: relative;
        }
      `}</style>
      {/* eslint-disable-next-line @next/next/no-sync-scripts -- runtime env must load before the app reads it */}
      <script src="/__ENV.js" />
      <main className={`font-sans ${jakarta.variable} ${vazirmatn.variable}`}>
        <QueryClientProvider client={queryClient}>
          <KeyboardShortcutProvider>
            <LinguiProviderWrapper>
              <FontSizeProvider>
                <ThemeProvider
                  attribute="class"
                  defaultTheme="system"
                  enableSystem
                >
                  <ModalProvider>
                    <PopupProvider>
                      <ApiUnavailableBanner />
                      {posthogKey ? (
                        <PostHogProvider client={posthog}>
                          {getLayout(<Component {...pageProps} />)}
                        </PostHogProvider>
                      ) : (
                        getLayout(<Component {...pageProps} />)
                      )}
                    </PopupProvider>
                  </ModalProvider>
                </ThemeProvider>
              </FontSizeProvider>
            </LinguiProviderWrapper>
          </KeyboardShortcutProvider>
        </QueryClientProvider>
      </main>
    </>
  );
};

export default MyApp;
