/** Crore, lakh, thousand, hundred: how many of each there are, biggest first. */
const STEPS = [10000000, 100000, 1000, 100];

function spell(value: number, small: string[], names: string[]): string {
  const said: string[] = [];
  let left = value;
  STEPS.forEach((step, i) => {
    const count = Math.floor(left / step);
    if (count) said.push(spell(count, small, names), names[i]);
    left %= step;
  });
  if (left) said.push(small[left]);
  return said.join(" ");
}

const ONES = "Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen".split(" ");
const TENS = "Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety".split(" ");
const ENGLISH = Array.from({ length: 100 }, (_, n) => (n < 20 ? ONES[n] : [TENS[Math.floor(n / 10) - 2], n % 10 ? ONES[n % 10] : ""].join(" ").trim()));
const HINDI = `शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस
बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस
चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ
साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी
अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे`.split(/\s+/);

const split = (amount: number) => {
  const paise = Math.round((Math.abs(amount) + Number.EPSILON) * 100);
  return { rupees: Math.floor(paise / 100), paise: paise % 100 };
};

/** "Rupees Two Lakh Fourteen and Paise Fifty Only", as it goes on a cheque. */
export function inWords(amount: number): string {
  const { rupees, paise } = split(amount);
  const words = [
    rupees || !paise ? `Rupees ${spell(rupees, ENGLISH, ["Crore", "Lakh", "Thousand", "Hundred"]) || ENGLISH[0]}` : null,
    paise ? `Paise ${ENGLISH[paise]}` : null,
  ];
  return `${words.filter(Boolean).join(" and ")} Only`;
}

/** The same in Hindi: "साठ हज़ार रुपये मात्र". */
export function inHindi(amount: number): string {
  const { rupees, paise } = split(amount);
  const words = [
    rupees || !paise ? `${spell(rupees, HINDI, ["करोड़", "लाख", "हज़ार", "सौ"]) || HINDI[0]} ${rupees === 1 ? "रुपया" : "रुपये"}` : null,
    paise ? `${HINDI[paise]} ${paise === 1 ? "पैसा" : "पैसे"}` : null,
  ];
  return `${words.filter(Boolean).join(" और ")} मात्र`;
}
