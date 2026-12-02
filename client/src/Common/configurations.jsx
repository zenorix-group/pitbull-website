// Public OAuth client ID; override per environment with VITE_GOOGLE_CLIENT_ID.
export const GOOGLE_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  "628424458787-qkhchkq95n7ht13oneer3692talfp63f.apps.googleusercontent.com";

export const config = {
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
};
export const appJson = {
  "Content-Type": "application/json",
};

export const multiForm = {
  // Do not set Content-Type manually for multipart/form-data here;
  // let the browser/axios set it (including boundary) when using FormData.
};
export const configMultiPart = {
  // Intentionally omit Content-Type header so axios can set it for FormData
  headers: {},
  withCredentials: true,
};

export const handleError = (error, rejectWithValue) => {
  const serverMessage = error?.response?.data?.error;
  if (serverMessage) {
    return rejectWithValue(serverMessage);
  }
  return rejectWithValue(error?.message || "Something went wrong. Please try again.");
};

export const lineChartNoDecoration = {
  plugins: {
    legend: { display: false },
  },
  scales: {
    x: {
      display: false,
    },
    y: {
      display: false,
    },
  },
};

export const lineChartNoGridNoLegend = {
  maintainAspectRatio: false,
  plugins: {
    legend: false,
  },
  scales: {
    x: {
      grid: {
        display: false,
      },
    },
    y: {
      grid: {
        display: false,
      },
    },
  },
};
