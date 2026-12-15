import localFont from "next/font/local";

export const inter = localFont({
  src: [
    { path: "../fonts/Inter-Regular.otf", weight: "400" },
    { path: "../fonts/Inter-Medium.otf", weight: "500" },
    { path: "../fonts/Inter-SemiBold.otf", weight: "600" },
    { path: "../fonts/Inter-Bold.otf", weight: "700" },
  ],
  variable: "--font-inter",
  display: "swap",
});

export const poppins = localFont({
  src: [{ path: "../fonts/Poppins-Bold.ttf", weight: "700" }],
  variable: "--font-poppins",
  display: "swap",
});
