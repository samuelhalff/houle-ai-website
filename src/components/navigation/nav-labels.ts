/** Accessible names and small texts of the header controls, per site language. */
export const NAV_UI = {
  fr: { primary: "Navigation principale", openMenu: "Ouvrir le menu", closeMenu: "Fermer le menu", appearance: "Apparence", theme: "Thème", system: "Système", light: "Clair", dark: "Sombre", toggleTheme: "Changer de thème" },
  en: { primary: "Main navigation", openMenu: "Open menu", closeMenu: "Close menu", appearance: "Appearance", theme: "Theme", system: "System", light: "Light", dark: "Dark", toggleTheme: "Change theme" },
  de: { primary: "Hauptnavigation", openMenu: "Menü öffnen", closeMenu: "Menü schliessen", appearance: "Darstellung", theme: "Design", system: "System", light: "Hell", dark: "Dunkel", toggleTheme: "Design wechseln" },
  es: { primary: "Navegación principal", openMenu: "Abrir el menú", closeMenu: "Cerrar el menú", appearance: "Apariencia", theme: "Tema", system: "Sistema", light: "Claro", dark: "Oscuro", toggleTheme: "Cambiar el tema" },
  pt: { primary: "Navegação principal", openMenu: "Abrir o menu", closeMenu: "Fechar o menu", appearance: "Aparência", theme: "Tema", system: "Sistema", light: "Claro", dark: "Escuro", toggleTheme: "Mudar o tema" },
} as const;

export type NavUi = (typeof NAV_UI)[keyof typeof NAV_UI];

export function navUi(locale?: string | null): NavUi {
  return NAV_UI[(locale || "fr") as keyof typeof NAV_UI] ?? NAV_UI.fr;
}
