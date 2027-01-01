import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import Splash from "./components/Splash";
import "./index.css";
import "./product.css";
import "./components/nav-typography.css";
import "./components/buttons.css";
import "./components/radius.css";
import "./components/titles.css";
// import { GoogleOAuthProvider } from "@react-oauth/google";

import { store } from "./redux/store";
import { Provider } from "react-redux";
import { watchSessionExpiry } from "./Common/sessionExpiry";
import { retryCatalogRequests } from "./Common/catalogRetry";

watchSessionExpiry(store);
retryCatalogRequests();
// import { GOOGLE_ID } from "./Common/configurations.jsx";
// const GOOGLE_ID =
//   "628424458787-qkhchkq95n7ht13oneer3692talfp63f.apps.googleusercontent.com";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Provider store={store}>
      {/* <GoogleOAuthProvider clientId={`${GOOGLE_ID}`}> */}
        <App />
        <Splash />
      {/* </GoogleOAuthProvider> */}
    </Provider>
  </React.StrictMode>
);
