/** What the visitor chose. With "system", the page follows the device's own setting. */
export type Theme = "system" | "light" | "dark";

/** The theme after one click. The first click away from "system" always changes how the page looks. */
export function nextTheme(theme: Theme, systemIsDark: boolean): Theme {
  const order: Theme[] = systemIsDark
    ? ["system", "light", "dark"]
    : ["system", "dark", "light"];
  return order[(order.indexOf(theme) + 1) % order.length];
}
