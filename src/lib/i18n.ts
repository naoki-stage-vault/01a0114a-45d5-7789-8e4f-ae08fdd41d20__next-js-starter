/** Minimal i18n: en + es dictionaries with a tiny t() lookup.
 *  UI strings live here so both the Next pages and the overlay share them. */

export type Locale = "en" | "es";

export type MessageKey = keyof typeof en;

export const en = {
  extName: "REdefined",
  extDescription: "Turn selected text into a clear, structured prompt using an LLM.",
  // Context menu
  menuRoot: "Refine selection with REdefined",
  menuStructured: "Structured prompt",
  menuConcise: "Concise version",
  menuExpand: "Expand with more context",
  menuCode: "Code / debug",
  menuTicket: "Ticket (context, behavior, repro)",
  menuOptions: "REdefined options…",
  // Overlay
  overlayTitle: "REdefined",
  overlayOriginal: "Original",
  overlayRefined: "Refined",
  overlayDiff: "Diff",
  overlayReplace: "Replace",
  overlayCopy: "Copy",
  overlayRegenerate: "Regenerate",
  overlayEdit: "Edit",
  overlayClose: "Close (Esc)",
  overlayNoSelection: "No text selected. Select some text on the page first.",
  overlayReadonlyCopied: "This field is read-only — the refined text was copied to your clipboard.",
  overlayCopied: "Copied to clipboard.",
  overlayReplaceFailed: "Could not replace the text in this page.",
  overlayStreaming: "Generating…",
  overlayStreamingRetry: "Retrying ({n}/{m})…",
  overlayError: "Error: {message}",
  overlaySaveEdited: "Save",
  overlayCancelEdit: "Cancel",
  // Errors
  errNoApiKey: "No API key configured. Open REdefined options and add one.",
  errUnauthorized: "The API rejected the key. Check it in options.",
  errRateLimit: "Rate limited by the provider.",
  errTimeout: "The request timed out.",
  errServer: "The provider returned a server error.",
  errNetwork: "Network error. Check your connection.",
  errInvalidResponse: "The provider returned an invalid response.",
  errUnknown: "Unexpected error.",
  // Popup
  popupTitle: "REdefined",
  popupCurrentSite: "Current site",
  popupDisableSite: "Disabled on this site",
  popupEnableSite: "Enabled on this site",
  popupQuickRefine: "Refine selection on this tab",
  popupRecent: "Recent refinements",
  popupEmptyHistory: "No refinements yet.",
  popupOpenOptions: "Options",
  popupPrivacy: "Privacy policy",
  // Options
  optionsTitle: "REdefined options",
  optionsProvider: "Provider",
  optionsApiKey: "API key",
  optionsApiKeyPlaceholder: "Paste your API key",
  optionsApiKeySet: "A key is stored (encrypted). Paste a new one to replace it.",
  optionsApiKeyNone: "No key stored.",
  optionsModel: "Model",
  optionsBaseUrl: "Base URL (optional)",
  optionsDefaultMode: "Default mode",
  optionsTheme: "Theme",
  optionsThemeLight: "Light",
  optionsThemeDark: "Dark",
  optionsThemeSystem: "System",
  optionsLocale: "Language",
  optionsTelemetry: "Anonymous telemetry (no PII)",
  optionsTelemetryHint: "Sends only event names, mode and provider. Never sends your text.",
  optionsExcluded: "Excluded domains",
  optionsExcludedHint: "REdefined stays off on these sites (banks, webmail). One per line.",
  optionsSave: "Save",
  optionsSaved: "Saved.",
  optionsSaveFailed: "Could not save.",
  optionsKeyEncrypted: "API keys are encrypted with Web Crypto (AES-GCM) before being stored locally.",
  // History
  historySearch: "Search history…",
  historyClearAll: "Clear all",
  historyExport: "Export JSON",
  historyEmpty: "No entries.",
  historyDeleted: "Entry deleted.",
  historyCleared: "History cleared.",
} as const;

export const es: Record<MessageKey, string> = {
  extName: "REdefined",
  extDescription: "Convierte texto seleccionado en un prompt claro y estructurado usando un LLM.",
  menuRoot: "Refinar selección con REdefined",
  menuStructured: "Prompt estructurado",
  menuConcise: "Versión concisa",
  menuExpand: "Expandir con más contexto",
  menuCode: "Código / depuración",
  menuTicket: "Ticket (contexto, comportamiento, repro)",
  menuOptions: "Opciones de REdefined…",
  overlayTitle: "REdefined",
  overlayOriginal: "Original",
  overlayRefined: "Refinado",
  overlayDiff: "Diff",
  overlayReplace: "Reemplazar",
  overlayCopy: "Copiar",
  overlayRegenerate: "Regenerar",
  overlayEdit: "Editar",
  overlayClose: "Cerrar (Esc)",
  overlayNoSelection: "No hay texto seleccionado. Selecciona texto en la página primero.",
  overlayReadonlyCopied: "Este campo es de solo lectura — el texto refinado se copió al portapapeles.",
  overlayCopied: "Copiado al portapapeles.",
  overlayReplaceFailed: "No se pudo reemplazar el texto en esta página.",
  overlayStreaming: "Generando…",
  overlayStreamingRetry: "Reintentando ({n}/{m})…",
  overlayError: "Error: {message}",
  overlaySaveEdited: "Guardar",
  overlayCancelEdit: "Cancelar",
  errNoApiKey: "No hay clave de API configurada. Abre las opciones de REdefined y añade una.",
  errUnauthorized: "La API rechazó la clave. Revísala en opciones.",
  errRateLimit: "La API limitó la tasa de peticiones.",
  errTimeout: "La petición agotó el tiempo de espera.",
  errServer: "El proveedor devolvió un error de servidor.",
  errNetwork: "Error de red. Revisa tu conexión.",
  errInvalidResponse: "El proveedor devolvió una respuesta inválida.",
  errUnknown: "Error inesperado.",
  popupTitle: "REdefined",
  popupCurrentSite: "Sitio actual",
  popupDisableSite: "Desactivado en este sitio",
  popupEnableSite: "Activado en este sitio",
  popupQuickRefine: "Refinar selección en esta pestaña",
  popupRecent: "Refinamientos recientes",
  popupEmptyHistory: "Aún no hay refinamientos.",
  popupOpenOptions: "Opciones",
  popupPrivacy: "Política de privacidad",
  optionsTitle: "Opciones de REdefined",
  optionsProvider: "Proveedor",
  optionsApiKey: "Clave de API",
  optionsApiKeyPlaceholder: "Pega tu clave de API",
  optionsApiKeySet: "Hay una clave guardada (cifrada). Pega una nueva para reemplazarla.",
  optionsApiKeyNone: "No hay clave guardada.",
  optionsModel: "Modelo",
  optionsBaseUrl: "URL base (opcional)",
  optionsDefaultMode: "Modo por defecto",
  optionsTheme: "Tema",
  optionsThemeLight: "Claro",
  optionsThemeDark: "Oscuro",
  optionsThemeSystem: "Sistema",
  optionsLocale: "Idioma",
  optionsTelemetry: "Telemetría anónima (sin PII)",
  optionsTelemetryHint: "Envía solo nombres de eventos, modo y proveedor. Nunca envía tu texto.",
  optionsExcluded: "Dominios excluidos",
  optionsExcludedHint: "REdefined permanece desactivado en estos sitios (bancos, webmail). Uno por línea.",
  optionsSave: "Guardar",
  optionsSaved: "Guardado.",
  optionsSaveFailed: "No se pudo guardar.",
  optionsKeyEncrypted:
    "Las claves de API se cifran con Web Crypto (AES-GCM) antes de guardarse localmente.",
  historySearch: "Buscar en el historial…",
  historyClearAll: "Borrar todo",
  historyExport: "Exportar JSON",
  historyEmpty: "Sin entradas.",
  historyDeleted: "Entrada eliminada.",
  historyCleared: "Historial borrado.",
};

export type Messages = typeof en;

export function t(locale: Locale, key: MessageKey, vars?: Record<string, string | number>): string {
  const dict = locale === "es" ? es : en;
  let str: string = dict[key] ?? en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}

export function detectLocale(): Locale {
  if (typeof navigator !== "undefined") {
    const nav = navigator.language?.toLowerCase() ?? "";
    if (nav.startsWith("es")) return "es";
  }
  return "en";
}
