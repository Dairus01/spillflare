/**
 * Reviewed identities for operator labels used in the NOSDRA feed.
 * Labels without an entry are displayed exactly as supplied. Corporate history
 * is context only: records are never moved from one label to another.
 */
export type OperatorIdentity = {
  /** Slug of the source label. */
  slug: string;
  display: string;
  fullName?: string;
  history?: string;
  related?: string[];
  source?: { title: string; url: string };
};

export const operatorIdentities: OperatorIdentity[] = [
  { slug: "naoc", display: "NAOC (Agip)", fullName: "Nigerian Agip Oil Company", history: "Oando completed its acquisition of Nigerian Agip Oil Company from Eni in August 2024.", related: ["oando", "agip"], source: { title: "THISDAY, 23 August 2024", url: "https://www.thisdaylive.com/2024/08/23/oando-completes-783-million-acquisition-of-enis-subsidiary-nigerian-agip-oil-company/" } },
  { slug: "spdc", display: "SPDC (Shell)", fullName: "Shell Petroleum Development Company of Nigeria", history: "Shell's sale of SPDC to the Renaissance consortium completed in March 2025, and the company was renamed Renaissance Africa Energy Company Limited.", related: ["renaissance"], source: { title: "Nairametrics, 14 March 2025", url: "https://nairametrics.com/2025/03/14/renaissance-finalizes-acquisition-of-shells-nigerian-subsidiary-renames-company/" } },
  { slug: "renaissance", display: "Renaissance", fullName: "Renaissance Africa Energy Company", history: "Renaissance is the renamed Shell Petroleum Development Company of Nigeria (SPDC), following a sale completed in March 2025. Records supplied under the SPDC label stay on the SPDC page.", related: ["spdc"], source: { title: "Nairametrics, 14 March 2025", url: "https://nairametrics.com/2025/03/14/renaissance-finalizes-acquisition-of-shells-nigerian-subsidiary-renames-company/" } },
  { slug: "mpn", display: "MPN (Mobil)", fullName: "Mobil Producing Nigeria", history: "Seplat Energy completed its acquisition of Mobil Producing Nigeria Unlimited from ExxonMobil in December 2024.", related: ["seplat"], source: { title: "THISDAY, 13 December 2024", url: "https://www.thisdaylive.com/2024/12/13/seplat-energy-completes-acquisition-of-mobil-nigeria-set-to-double-production/" } },
  { slug: "seplat", display: "Seplat", fullName: "Seplat Energy", history: "Seplat Energy completed its acquisition of Mobil Producing Nigeria Unlimited in December 2024. Records supplied under the MPN label stay on the MPN page.", related: ["mpn"], source: { title: "THISDAY, 13 December 2024", url: "https://www.thisdaylive.com/2024/12/13/seplat-energy-completes-acquisition-of-mobil-nigeria-set-to-double-production/" } },
  { slug: "oando", display: "Oando", history: "Oando completed its acquisition of Nigerian Agip Oil Company (NAOC) in August 2024. Records supplied under the NAOC label stay on the NAOC page.", related: ["naoc"], source: { title: "THISDAY, 23 August 2024", url: "https://www.thisdaylive.com/2024/08/23/oando-completes-783-million-acquisition-of-enis-subsidiary-nigerian-agip-oil-company/" } },
  { slug: "npdc", display: "NPDC", fullName: "Nigerian Petroleum Development Company", history: "NPDC is the former name of NNPC E&P Limited (NEPL).", related: ["nepl"], source: { title: "NNPC Limited, NNPC E&P Limited", url: "https://nnpcgroup.com/nnpc-e-and-p-limited-nepl" } },
  { slug: "nepl", display: "NEPL", fullName: "NNPC E&P Limited", history: "NEPL was formerly the Nigerian Petroleum Development Company (NPDC). Records supplied under the NPDC label stay on the NPDC page.", related: ["npdc"], source: { title: "NNPC Limited, NNPC E&P Limited", url: "https://nnpcgroup.com/nnpc-e-and-p-limited-nepl" } },
  { slug: "ppmc", display: "PPMC", fullName: "Pipelines and Products Marketing Company", related: ["npsc"], source: { title: "NNPC Limited, Nigerian Pipelines and Storage Company", url: "https://nnpcgroup.com/nigerian-pipelines-and-storage-company-npsc" } },
  // Capitalisation only.
  { slug: "chevron", display: "Chevron" },
  { slug: "total", display: "Total" },
  { slug: "addax", display: "Addax" },
  { slug: "esso", display: "Esso" },
];
