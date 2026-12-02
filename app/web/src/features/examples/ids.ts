// Three curated starter examples matching the reduced v0.5 scope:
// 02 = 2^k screening factorial, 03 = CCRD response surface, 01 = One-Way ANOVA + Tukey.
export const EXAMPLE_IDS = ["03", "02", "01"] as const;
export type ExampleId = (typeof EXAMPLE_IDS)[number];
