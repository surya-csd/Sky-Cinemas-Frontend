// The only place that reads build-time environment variables. Everything here is public.
/** In dev the ASMX is reached through the Vite proxy (same-origin); a build calls the live service directly. */
/** The ONE place for the live server address. Set VITE_LIVE_ORIGIN (e.g. http://...) to switch every default below. */
const LIVE_ORIGIN = (import.meta.env.VITE_LIVE_ORIGIN || "https://www.skycinemaskw.com").replace(/\/$/, "");
const DEFAULT_WS = import.meta.env.DEV
  ? "/WSVistaWebClientJSON/DataServiceJson.asmx"
  : `${LIVE_ORIGIN}/WSVistaWebClientJSON/DataServiceJson.asmx`;
export const env = {
  /** The existing production ASMX service the old website's mobile apps and kiosk already use. */
  wsBaseUrl:
    import.meta.env.VITE_WS_BASE_URL ||
    DEFAULT_WS,
  /** Origin of the live website, which serves the Admin Panel's uploaded banner images. */
  siteOrigin: (
    import.meta.env.VITE_SITE_ORIGIN || LIVE_ORIGIN
  ).replace(/\/$/, ""),
  /**
   * Base URL of the existing ASP.NET MVC website. Empty means same origin, which is what production uses when React is
   * served from the SKY Cinemas domain, and what the development proxy (vite.config.ts) provides.
   */
  mvcBaseUrl: (import.meta.env.VITE_MVC_BASE_URL || "").replace(/\/$/, ""),
  /**
   * Posts the visitor's choice to the legacy MVC booking entry. OFF by default: that POST has not been verified against a test
   * environment (docs/MVC_INTEGRATION_STATUS.md). Only the exact value "true" turns it on.
   */
  mvcBookingHandoff: import.meta.env.VITE_MVC_BOOKING_HANDOFF === "true",
  /**
   * Allows the seat map to be read from the live ASMX GetSeatLayoutNew. OFF by default: that operation opens a temporary Vista order
   * and cancels it again, which needs explicit approval before it runs against production. Only the exact value "true" turns it on.
   */
  liveSeatLayout: import.meta.env.VITE_LIVE_SEAT_LAYOUT === "true",
  /**
   * Reads the seat map from the read-only ASMX methods GetSeatPlan and GetTicketPrices (preferred source). They must be deployed
   * first (docs/SEAT_PLAN_READONLY_ENDPOINT.md). Neither opens a Vista order. OFF by default; only the exact value "true" turns it on.
   */
  seatPlanApi: import.meta.env.VITE_SEAT_PLAN_API === "true",
  /** The single-file read-only service (deploy/seat-plan/SeatPlan.asmx), next to the main ASMX unless overridden. */
  seatPlanService:
    import.meta.env.VITE_SEAT_PLAN_URL ||
    (
      import.meta.env.VITE_WS_BASE_URL ||
      DEFAULT_WS
    ).replace(/DataServiceJson\.asmx$/i, "SeatPlan.asmx"),
  /**
   * Reads the seat map from the existing MVC booking pages (entry POST, category POST, then the seat page the legacy site renders).
   * That sets the legacy booking cookie and makes the MVC server open and cancel a temporary Vista order, exactly as for a visitor
   * of the old site. OFF by default; only the exact value "true" turns it on. Needs React and MVC on the same origin.
   */
  liveMvcSeats: import.meta.env.VITE_LIVE_MVC_SEATS === "true",
  /**
   * Allows the ASMX BookSeat hold (creates a real Vista order and a booking row). OFF by default and needs explicit approval.
   * Only the exact value "true" turns it on.
   */
  liveSeatHold: import.meta.env.VITE_LIVE_SEAT_HOLD === "true",
  /** Vista cinema code of the single SKY Cinemas site (legacy `defaultcinemacode`). */
  cinemaId: import.meta.env.VITE_CINEMA_ID || "0000000001",
} as const;
