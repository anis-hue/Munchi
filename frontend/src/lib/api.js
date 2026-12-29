// Helper for calling the FastAPI backend with the user's Supabase access token.
import { supabase } from "./supabase";

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

function extractErrorMessage(data, fallback) {
  if (!data) return fallback;
  if (typeof data.detail === "string") return data.detail;
  if (Array.isArray(data.detail) && data.detail.length > 0) {
    return data.detail
      .map((item) => item?.msg || JSON.stringify(item))
      .join("; ");
  }
  if (typeof data.message === "string") return data.message;
  return fallback;
}

/**
 * @param {string} path
 * @param {{ method?: string, body?: any, baseUrl?: string }} [options]
 */

export async function apiRequest(path, { method = "GET", body, baseUrl } = {}) {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData?.session?.access_token;

  const headers = {
    Accept: "application/json",
  };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${baseUrl || API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(
      `Cannot reach the backend server at ${baseUrl || API_BASE_URL}. Make sure it is running.`,
    );
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { detail: text };
    }
  }

  if (!response.ok) {
    const error = new Error(
      extractErrorMessage(data, `Request failed (${response.status})`),
    );
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}
