// Configuración oficial de apariencia de Clerk para evitar selectores CSS sobre clases internas (.cl-*)
export const APARIENCIA_AUTENTICACION_CLERK = {
  variables: {
    colorPrimary: "#0c161c",
    colorBackground: "#ffffff",
    colorText: "#0c161c",
    colorTextSecondary: "#64748b",
    colorNeutral: "#0c161c",
    colorInputBackground: "#ffffff",
    colorInputText: "#0f172a",
    colorDanger: "#dc2626",
    borderRadius: "10px",
    fontFamily: "var(--fuente-inter), Inter, system-ui, sans-serif",
    fontFamilyButtons: "var(--fuente-inter), Inter, system-ui, sans-serif",
  },
  elements: {
    rootBox: "w-full max-w-full",
    cardBox: "w-full max-w-full shadow-none border-0 rounded-none bg-transparent m-0 p-0",
    card: "w-full shadow-none border-0 rounded-none bg-transparent m-0 p-0 gap-4",
    main: "w-full m-0 p-0 gap-4",
    header: "text-left items-start space-y-1 m-0 p-0",
    headerTitle: "text-[22px] font-bold tracking-tight text-[#0c161c]",
    headerSubtitle: "text-[13.5px] text-slate-500 leading-relaxed",
    socialButtons: "w-full gap-2.5",
    socialButtonsBlockButton:
      "h-11 min-h-11 px-3.5 rounded-[10px] border border-slate-300 bg-white text-slate-900 text-[13.5px] font-semibold shadow-none hover:bg-slate-50 hover:border-slate-400 transition",
    socialButtonsIconButton:
      "h-11 min-h-11 rounded-[10px] border border-slate-300 bg-white text-slate-900 shadow-none hover:bg-slate-50 hover:border-slate-400 transition",
    dividerRow: "my-0",
    dividerLine: "bg-slate-200",
    dividerText: "text-[11px] font-semibold uppercase tracking-wider text-slate-400",
    form: "w-full gap-3.5",
    formFieldRow: "m-0 gap-3",
    formFieldLabelRow: "mb-1.5",
    formFieldLabel: "text-[13px] font-semibold text-slate-700",
    formFieldAction: "text-xs font-semibold text-[#1b5a87] hover:text-[#0c161c]",
    formFieldInput:
      "h-11 min-h-11 rounded-[10px] border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-400 focus:border-[#0c161c] shadow-none",
    otpCodeFieldInput:
      "h-11 min-h-11 rounded-[10px] border border-slate-300 bg-white text-slate-900 font-bold",
    formButtonPrimary:
      "h-11 min-h-11 rounded-[10px] border border-[#0c161c] bg-[#0c161c] hover:bg-[#172a36] hover:border-[#172a36] text-sm font-semibold text-white tracking-[0.01em] shadow-none transition normal-case",
    footer: "bg-transparent border-0 shadow-none mt-0.5 pt-3 px-0 pb-0",
    footerAction: "p-0 m-0 justify-center bg-transparent",
    footerActionText: "text-[13px] text-slate-500",
    footerActionLink: "text-[13px] font-bold text-[#0c161c] hover:text-[#1b5a87] hover:underline",
  },
};
