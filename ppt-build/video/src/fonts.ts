import { loadFont as inter } from "@remotion/google-fonts/Inter";
import { loadFont as deva } from "@remotion/google-fonts/NotoSansDevanagari";

inter("normal", { weights: ["400", "500", "600", "700", "800", "900"], subsets: ["latin", "latin-ext"] });
deva("normal", { weights: ["500", "600", "700"], subsets: ["devanagari", "latin"] });
