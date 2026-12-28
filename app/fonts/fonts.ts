import { Hanken_Grotesk } from "next/font/google";

const AppFont = Hanken_Grotesk({
  // The ₹ sign is in the second one.
  subsets: ["latin", "latin-ext"],
});

export default AppFont;
