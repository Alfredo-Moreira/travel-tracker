/**
 * Who builds Globetrotted. Name, photo and "buy me a coffee" handles mirror the Ouril repo
 * (apps/web/src/content/developer.ts), so keep the two in step. Copy is a draft until Alfredo approves it.
 */
export const creator = {
  name: "Alfredo Moreira",
  firstName: "Alfredo",
  role: "Operations engineer",
  basedIn: "Wyoming, USA",
  roots: "Praia, Cape Verde",
  /** Square photo (480×480, from Ouril). The page shows initials if the file is missing. */
  photo: "/brand/creator.jpg",
  portfolio: { label: "alfredomoreira.dev", url: "https://www.alfredomoreira.dev/" },
  /** "Buy me a coffee": usernames without @ or $. Empty = that option isn't shown. */
  coffee: {
    /** Pre-filled amount, in US dollars, wherever the service's link supports it. */
    amountUsd: 5,
    /** Note pre-filled where the service supports it (Venmo). */
    note: "A coffee for Globetrotted",
    /** paypal.me username → https://paypal.me/<username>/<amount>USD */
    paypal: "devopsmoreira",
    /** Venmo username → https://venmo.com/<username>?txn=pay&amount=<amount> */
    venmo: "cv_badiu",
    /** Cash App $cashtag → https://cash.app/$<cashtag>/<amount> */
    cashapp: "cvbadiu007",
    /** Email or phone registered with Zelle (Zelle has no web link: shown with a copy button). */
    zelle: "amoreira20149@gmail.com",
  },
};

export type CoffeeLink = { key: "paypal" | "venmo" | "cashapp"; label: string; handle: string; href: string };

/** Each service's own "pay this person" link, with the amount pre-filled where supported. */
export function coffeeLinks(): CoffeeLink[] {
  const { amountUsd, note, paypal, venmo, cashapp } = creator.coffee;
  const links: CoffeeLink[] = [];
  if (paypal) links.push({ key: "paypal", label: "PayPal", handle: `@${paypal}`, href: `https://paypal.me/${encodeURIComponent(paypal)}/${amountUsd}USD` });
  if (venmo)
    links.push({
      key: "venmo",
      label: "Venmo",
      handle: `@${venmo}`,
      href: `https://venmo.com/${encodeURIComponent(venmo)}?txn=pay&amount=${amountUsd}&note=${encodeURIComponent(note)}`,
    });
  if (cashapp) links.push({ key: "cashapp", label: "Cash App", handle: `$${cashapp}`, href: `https://cash.app/$${encodeURIComponent(cashapp)}/${amountUsd}` });
  return links;
}
