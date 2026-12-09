// Anti-circumvention: contact details stay hidden until the buyer funds the escrow deposit.
export const maskPhone = (p: string) => (p ? p.replace(/\d(?=[\d\s()-]*\d{2}$)/g, "•") : "");
export const maskLastName = (l: string) => (l ? `${l[0]}.` : "");
export const maskEmail = (e: string) => {
  const [u, dom] = e.split("@");
  return u && dom ? `${u[0]}•••@•••.${dom.split(".").pop()}` : "";
};

const PHONE = /(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const URL = /\b(?:https?:\/\/|www\.)\S+/gi;

export function scrubContactInfo(text: string) {
  let hits = 0;
  const out = text
    .replace(EMAIL, () => (hits++, "[contact hidden until deposit]"))
    .replace(PHONE, () => (hits++, "[contact hidden until deposit]"))
    .replace(URL, () => (hits++, "[link hidden until deposit]"));
  return { text: out, hits };
}
