async function request(path, options = {}) {
  const response = await fetch(`/api/admin/${path}`, {
    credentials: "same-origin",
    ...options,
    headers: {
      "content-type": "application/json",
      ...(options.headers || {}),
    },
  });
  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("json")
    ? await response.json()
    : await response.text();
  if (!response.ok) {
    const error = new Error(data?.error || "The request could not be completed.");
    error.status = response.status;
    throw error;
  }
  return data;
}

export const adminApi = {
  login: (email, password) => request("login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  }),
  recover: (email, recoveryCode, newPassword) => request("recover", {
    method: "POST",
    body: JSON.stringify({ email, recoveryCode, newPassword }),
  }),
  me: () => request("me"),
  logout: () => request("logout", { method: "POST" }),
  password: (currentPassword, newPassword) => request("password", {
    method: "POST",
    body: JSON.stringify({ currentPassword, newPassword }),
  }),
  overview: () => request("overview"),
  analytics: (range) => request(`analytics?range=${encodeURIComponent(range)}`),
  installations: (range) => request(`installations?range=${encodeURIComponent(range)}`),
  users: (search = "", status = "") => request(
    `users?search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}`,
  ),
  userAction: (id, action, confirm = false) => request(`users/${id}/${action}`, {
    method: "POST",
    body: JSON.stringify({ confirm }),
  }),
  settings: {
    get: () => request("settings"),
    update: (settings) => request("settings", {
      method: "PUT",
      body: JSON.stringify(settings),
    }),
  },
  announcements: {
    list: () => request("announcements"),
    create: (announcement) => request("announcements", {
      method: "POST",
      body: JSON.stringify(announcement),
    }),
    update: (id, announcement) => request(`announcements/${id}`, {
      method: "PUT",
      body: JSON.stringify(announcement),
    }),
    delete: (id) => request(`announcements/${id}`, { method: "DELETE" }),
  },
  content: {
    list: () => request("content"),
    create: (item) => request("content", {
      method: "POST",
      body: JSON.stringify(item),
    }),
    update: (id, item) => request(`content/${id}`, {
      method: "PUT",
      body: JSON.stringify(item),
    }),
    delete: (id) => request(`content/${id}`, { method: "DELETE" }),
  },
  activity: () => request("activity"),
  owner: {
    get: () => request("owner"),
    update: (profile) => request("owner", {
      method: "PUT",
      body: JSON.stringify(profile),
    }),
  },
  sessions: {
    list: () => request("sessions"),
    revoke: (id) => request(`sessions/${id}`, { method: "DELETE" }),
  },
  exportCsv: async (range) => {
    const response = await fetch(`/api/admin/reports/export?range=${encodeURIComponent(range)}`, {
      credentials: "same-origin",
    });
    if (!response.ok) throw new Error("CSV export failed.");
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `roohi-hub-${range}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  },
};
