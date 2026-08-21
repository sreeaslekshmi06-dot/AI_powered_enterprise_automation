const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export async function apiRequest(endpoint, method = "GET", body = null) {
  const token = localStorage.getItem("token");
  const headers = { "Content-Type": "application/json" };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const config = { method, headers };
  if (body) {
    config.body = JSON.stringify(body);
  }

  try {
    const response = await fetch(`${API_BASE}${endpoint}`, config);

    let data;
    const contentType = response.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
      try {
        data = await response.json();
      } catch (e) {
        data = { error: "Failed to parse JSON response." };
      }
    } else {
      // Non-JSON response (e.g. 502/504 gateway timeout HTML or plain text)
      const text = await response.text();
      if (!response.ok) {
        data = { error: `Server error (${response.status}): Is the backend running on port 5000?` };
      } else {
        data = { message: text };
      }
    }

    if (!response.ok) {
      if (response.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.dispatchEvent(new CustomEvent("auth:unauthorized"));
      }
      return {
        success: false,
        status: response.status,
        error: data?.error || (response.status === 401 ? "Session expired. Please sign in again." : `Request failed with status ${response.status}`),
        sql: data?.sql || null,
      };
    }

    // If the backend returns a JSON array, store under data
    if (Array.isArray(data)) {
      return { success: true, status: response.status, data };
    }

    // For object responses, spread normally
    return { success: true, status: response.status, ...data };
  } catch (error) {
    return {
      success: false,
      error: error.message || "Network error — is the backend running on port 5000?",
    };
  }
}

// Convenience: safely extract array from apiRequest result.
export function getArray(res) {
  if (!res || !res.success) return [];
  if (Array.isArray(res.data)) return res.data;
  return [];
}
