import React from 'react'
import ReactDOM from 'react-dom/client'
import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import './index.css'
import { ThemeProvider } from './theme'
import { ToastProvider } from './toast'

import { getToken } from './api'
import Layout from './Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Vehicles from './pages/Vehicles'
import Drivers from './pages/Drivers'
import Trips from './pages/Trips'
import Maintenance from './pages/Maintenance'
import Finance from './pages/Finance'
import Reports from './pages/Reports'

function Protected({ children }) {
  if (!getToken()) return <Navigate to="/login" replace />
  return children
}

const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  {
    path: '/',
    element: <Protected><Layout /></Protected>,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'vehicles', element: <Vehicles /> },
      { path: 'drivers', element: <Drivers /> },
      { path: 'trips', element: <Trips /> },
      { path: 'maintenance', element: <Maintenance /> },
      { path: 'finance', element: <Finance /> },
      { path: 'reports', element: <Reports /> },
    ],
  },
])

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </ThemeProvider>
  </React.StrictMode>
)
