const brands = {
  nauticsecure: { name: "NauticSecure", mark: "NS", color: "#102c3f" },
  schepenkring: { name: "Schepenkring", mark: "SK", color: "#173d58" },
} as const;

const deploymentBrand = process.env.PLATFORM_BRAND ?? "nauticsecure";
if (deploymentBrand !== "nauticsecure" && deploymentBrand !== "schepenkring") {
  throw new Error("PLATFORM_BRAND must be nauticsecure or schepenkring.");
}

export const pwaBrand = brands[deploymentBrand];
