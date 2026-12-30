import { Home } from './pages/Home'
import { Classification } from './pages/Classification'
import { Detection } from './pages/Detection'
import { HowItWorks } from './pages/HowItWorks'
import { Research } from './pages/Research'
import { Documentation } from './pages/Documentation'
import { About } from './pages/About'

export const pages = [
  { path: '/', label: 'Home', Component: Home },
  { path: '/classification', label: 'Classification', Component: Classification },
  { path: '/detection', label: 'Detection', Component: Detection },
  { path: '/how-it-works', label: 'How It Works', Component: HowItWorks },
  { path: '/research', label: 'Research', Component: Research },
  { path: '/documentation', label: 'Documentation', Component: Documentation },
  { path: '/about', label: 'About', Component: About },
]
