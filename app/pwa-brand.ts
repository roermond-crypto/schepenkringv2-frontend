const brands = {
  nauticsecure: { name: "NauticSecure", mark: "NS", color: "#0c2a47" },
  schepenkring: { name: "Schepenkring", mark: "SK", color: "#0f2f4f" },
} as const;

const deploymentBrand = process.env.PLATFORM_BRAND ?? "schepenkring";
if (deploymentBrand !== "nauticsecure" && deploymentBrand !== "schepenkring") {
  throw new Error("PLATFORM_BRAND must be nauticsecure or schepenkring.");
}

export const pwaBrand = brands[deploymentBrand];
