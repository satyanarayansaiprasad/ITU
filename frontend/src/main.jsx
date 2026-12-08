import { patchGlobalFetch, setupAxiosInterceptors } from "./utils/backendManager";
import { initPwaManager } from "./utils/pwaManager";
import axios from "axios";
import React from "react";  
import ReactDOM from "react-dom/client";  
import App from "./App";  
import { BrowserRouter } from "react-router-dom";

// Initialize backend failover/retry interceptors
patchGlobalFetch();
setupAxiosInterceptors(axios);

// Automatically register visitor as a PWA user and capture install events
initPwaManager();

ReactDOM.createRoot(document.getElementById("root")).render(  
  <React.StrictMode> 
    <BrowserRouter>
    <App />  
    </BrowserRouter> 
  </React.StrictMode>  
);  
