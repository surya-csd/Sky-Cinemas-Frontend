/**
 * The existing ASP.NET MVC booking routes and the form fields their models accept.
 *
 * Verification (read-only, 2026-12-21, no cookie values recorded):
 * - GET /book-now/login answers 200 and starts a session (ASP.NET_SessionId: HttpOnly, SameSite=Lax, path=/).
 * - GET /book-now/select-category without that server-side state answers 301 -> /error/sessionfail.
 * - GET /book-now/select-category/seat-selection without state answers 301 -> /.
 * - GET /book-now/select-category/seat-selection/payment without state answers 301 -> /error.
 * - No Access-Control-* headers on these routes, so a browser on another origin cannot read them.
 * What is NOT verified: which request first creates the booking state. See docs/MVC_INTEGRATION_STATUS.md.
 */
export const mvcRoutes = {
  login: '/book-now/login',
  /** The site's own sign-in page (LoginController): its POST sets the loggedin and UDID cookies and answers 301 -> "/". Used outside a booking. */
  siteLogin: '/login',
  /** MyAccountController: POST with strType=1 changes the signed-in user's password and answers 200 with the result in an alert box. */
  myAccount: '/my-account',
  /** The site's account-creation page. Its POST answers 301 to "/" (the home page, which cancels a held order), so it is only ever posted with redirect: 'manual'. */
  register: '/register',
  /** Contact_UsController: POST saves the message in SQL (usp_insert_Contactus) and e-mails info@skycinemaskw.com. Needs the session captcha. */
  contactUs: '/contact-us',
  /** The security-check image. Drawing it stores the answer in the visitor's ASP.NET session, which the contact POST compares. */
  captcha: '/captcha.ashx',
  selectCategory: '/book-now/select-category',
  seatSelection: '/book-now/select-category/seat-selection',
  payment: '/book-now/select-category/seat-selection/payment',
} as const

/**
 * The booking entry point of the legacy site: the film's "Date / Time / Quantity" page posts its form here.
 * Verified from the local legacy source (RouteConfig.cs "MovieInfoBook", Movie-InformationController.Date_Time_Quantity POST,
 * Views/Movie_Information/Date-Time-Quantity.cshtml form frm_movieinfodatetime, js/PageFn/movie-information.js).
 * `tab` is the page tab. It MUST be present: the live server answers an entry POST without it (…/m/{id}/) with 302 /Error/InternalServer,
 * but accepts …/m/{id}/NowShowing (found by a live test). The POST handler itself does not use the value.
 */
export const movieInfoBookingRoute = (movieId: string, tab = 'NowShowing') =>
  `/movie-information/date-time-quantity/m/${encodeURIComponent(movieId)}/${encodeURIComponent(tab)}`

export type MvcRoute = string

/** Where the MVC site sends a visitor whose booking state is missing. */
export const mvcFailurePaths = {
  sessionExpired: '/error/sessionfail',
  error: '/error',
} as const

/**
 * Property names of the MVC models (from the inspected SkyCinemasWeb.dll). They are the names the model binder reads.
 * Being listed here proves a name exists, not that the server trusts the value: the server stays authoritative.
 */
export const mvcFields = {
  selectCategory: [
    'strBookingCinema', 'strBookingSession', 'strBookingExperience', 'strBookingShowDate', 'strBookingShowTime',
    'strBookingMovie', 'strBookingMovieID', 'strBookingQty', 'strBookingCategory', 'strDisplayCategory', 'strEdit',
    'strAreaTypes', 'strSelectExperience', 'strSelectDate', 'strSelectTime', 'strSelectQty',
  ],
  // Seat identifiers and layout come from the MVC page itself; React never invents them.
  seatSelection: [
    'strBookingCinema', 'strBookingSession', 'strBookingShowDate', 'strBookingShowTime', 'strBookingMovie',
    'strBookingQty', 'strBookingCategory', 'strBookingExperience', 'strCancel', 'strSeats', 'strPrice',
    'hddSelectedSeats', 'hddTicketQty',
  ],
  // The legacy entry form (frm_movieinfodatetime). strDateCount is on the form but the server ignores it, so it is not sent.
  bookingInit: [
    'strBookingCinema', 'strBookingExperience', 'strBookingSession', 'strBookingShowDate', 'strBookingShowTime',
    'strBookingMovie', 'strBookingQty',
  ],
  // /book-now/login (BtnFrom = Login | Guest | Forgot): the legacy page's hidden form (Views/BookNow/Login.cshtml).
  login: ['Name', 'EmailID', 'Mobile', 'Password', 'BtnFrom', 'Register'],
  // /register (BtnFrom is "Guest" on that page, Register = 1): Views/Register/Index.cshtml.
  register: ['Name', 'EmailID', 'Mobile', 'Password', 'CreatePwd', 'ConfirmPwd', 'BtnFrom', 'Register'],
  // /my-account, strType 1 = change password (Views/My_Account/Index.cshtml, js/PageFn/myaccount.js).
  myAccount: ['strType', 'strOldPassword', 'strNewPassword', 'strFirstName', 'strLastName', 'strMobile', 'strAddress1', 'strAddress2', 'strPrepaidCardNumber'],
  // /contact-us (ContactEN): Views/Contact_Us/Index.cshtml form frm_contact.
  contact: ['strName', 'strEmail', 'strMobile', 'strSubject', 'strMessage', 'strCaptcha'],
  // Payment totals are recomputed by the server, never trusted from here.
  payment: ['strPayment', 'strTimer', 'strMemberCardNumber'],
} as const satisfies Record<string, readonly string[]>

export type MvcForm = keyof typeof mvcFields
