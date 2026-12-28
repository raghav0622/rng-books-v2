import localFont from "next/font/local";

/**
 * Anek Latin (OFL.txt), cut down to the letters, figures and signs the app
 * shows: every width from narrow to normal and every weight in one small file.
 */
const AppFont = localFont({
  src: "./anek.woff2",
  weight: "500 800",
  declarations: [{ prop: "font-stretch", value: "75% 100%" }],
  fallback: ["system-ui", "sans-serif"],
});

export default AppFont;
