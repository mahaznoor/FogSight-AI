import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import "./product.css";
import About from "./About";
function Root(){
  if(location.pathname.replace(/\/$/,"")!=="/about")return <App/>;
  let urdu=false;
  try{urdu=!!JSON.parse(localStorage.getItem("fogsight.preferences.4")||"{}").urdu}catch{/* defaults */}
  document.documentElement.lang=urdu?"ur":"en";
  document.documentElement.dir=urdu?"rtl":"ltr";
  return <About urdu={urdu}/>;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
);
