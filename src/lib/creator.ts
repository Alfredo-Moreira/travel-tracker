/**
 * Who builds Globetrotted. Facts mirror the Badiu Games site (badiugames repo: src/data/site.ts → founder),
 * so keep the two in step. Copy is a draft until Alfredo approves it.
 */
export const creator = {
  name: "Alfredo Moreira",
  firstName: "Alfredo",
  role: "Operations engineer",
  basedIn: "Wyoming, USA",
  roots: "Praia, Cape Verde",
  /** Drop a square photo here (≥ 480×480). The page shows initials until the file exists. */
  photo: "/brand/creator.jpg",
  portfolio: { label: "alfredomoreira.dev", url: "https://www.alfredomoreira.dev/" },
  projects: [
    { name: "Ouril", url: "https://ouril.vercel.app/", blurb: "The Cape Verdean sowing game, digital." },
  ],
  /**
   * Optional "buy me a coffee" links, shown on the support page only when filled in, e.g.
   * { label: "Ko-fi", handle: "alfredomoreira", url: "https://ko-fi.com/alfredomoreira" }.
   */
  tips: [] as { label: string; handle: string; url: string }[],
};
