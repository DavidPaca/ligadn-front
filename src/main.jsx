import React from 'react'
import ReactDOM from 'react-dom/client'
import { StrictMode } from 'react'
// import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './index.css'

// Los nombres de días y meses se muestran en español en todo el admin
import dayjs from 'dayjs'
import 'dayjs/locale/es'
dayjs.locale('es')

// createRoot(document.getElementById('root')).render(
//   <StrictMode>
//     <App />
//   </StrictMode>,
// )

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);