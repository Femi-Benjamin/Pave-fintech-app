import axios from "axios";
import {
  getToken,
  isTokenValid,
  triggerAuthLogout,
  recordActivity,
} from "./authStorage";
import { needsPin, withPin } from "./pinGate";

const rawBaseUrl =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_BASE_URL) ||
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_URL) ||
  "https://pave-uuh6.onrender.com";
// In production, route API calls through the site's origin. This avoids
// browser CORS failures when the API host does not allow the deployed domain.
// Vercel forwards /api/* to the backend (see vercel.json).
const baseURL = import.meta.env?.PROD ? "" : rawBaseUrl.replace(/\/api\/v1$/, "");

export const api = axios.create({
  baseURL,
  headers: { "Content-Type": "application/json" },
});

const isAuthEndpointUrl = (url?: string) =>
  !!url && /\/(login|register|forgot-?password|reset-?password)/i.test(url);

// Request interceptor: attach token & validate expiry before sending
api.interceptors.request.use(async (config) => {
  recordActivity();

  const token = getToken();
  const isAuthEndpoint = isAuthEndpointUrl(config.url);

  if (token) {
    if (!isTokenValid(token)) {
      triggerAuthLogout("token_expired");
      return Promise.reject(
        new axios.Cancel("Session expired. Please log in again."),
      );
    }
    config.headers.Authorization = `Bearer ${token}`;
  } else if (!isAuthEndpoint && config.headers?.Authorization) {
    delete config.headers.Authorization;
  }

  if (config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  }

  if (needsPin(config.method, config.url)) {
    config.data = await withPin(config.data);
  }

  return config;
});

// Response interceptor.
// Only 401 means "not authenticated". 403 means "not allowed" (this backend even
// uses 403 for "You already had an account..."), so it must NEVER end the session.
// - Auth endpoints are skipped (a wrong password returns 401 and shouldn't redirect).
// - If there is no token, the session is already cleared, so parallel requests
//   that fail afterwards don't trigger another logout.
let sessionCheck: Promise<boolean> | null = null;

/**
 * A 401 from one endpoint doesn't always mean the session is over — the
 * backend can answer 401 for an action-specific reason. Before logging the
 * user out, ask an endpoint that every signed-in user can call. Only a 401
 * there ends the session; a network failure never does.
 */
function sessionStillValid(): Promise<boolean> {
  if (!sessionCheck) {
    sessionCheck = api
      .get("/api/v1/transaction/getWalletBalance", {
        __skipAuthLogout: true,
      } as Record<string, unknown>)
      .then(() => true)
      .catch((e) => e?.response?.status !== 401)
      .finally(() => {
        sessionCheck = null;
      });
  }
  return sessionCheck;
}

api.interceptors.response.use(
  (response) => {
    recordActivity();
    return response;
  },
  async (error) => {
    const status = error?.response?.status;
    const url: string | undefined = error?.config?.url;

    if (
      status === 401 &&
      !isAuthEndpointUrl(url) &&
      !(error?.config as Record<string, unknown> | undefined)?.__skipAuthLogout &&
      getToken()
    ) {
      if (!(await sessionStillValid())) {
        triggerAuthLogout("unauthorized");
      }
    }

    return Promise.reject(error);
  },
);
