import { currency } from "@/schema-utils";

/**
 * A sum of money as it is read: the rupees plain, the paise small and pale
 * beside them. `rupee` puts the sign before it, `minus` a − before one below
 * zero; in the books' lists Dr and Cr and the colour say that already.
 */
export function Amount({ value, dc, rupee, minus }: { value: number; dc?: "Dr" | "Cr"; rupee?: boolean; minus?: boolean }) {
  const text = currency(value).trim();
  const point = text.lastIndexOf(".");
  return (
    <>
      {minus && value < 0 ? "−" : null}
      {text.slice(rupee ? 0 : 1, point)}
      <span className="paise">{text.slice(point)}</span>
      {dc ? <span className="drcr"> {dc}</span> : null}
    </>
  );
}
