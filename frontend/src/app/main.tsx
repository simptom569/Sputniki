
import { createRoot } from 'react-dom/client'
import {QueryClient, QueryClientProvider} from '@tanstack/react-query'

import './assets/index.css'
import { ThemeProvider } from './providers/theme-provider.tsx'

import App from '@/pages/App.tsx'
import { TooltipProvider } from '@/shared/ui/tooltip.tsx'

const queryClient = new QueryClient();

createRoot(document.getElementById('root')!).render(
    <QueryClientProvider client={queryClient}>
        <ThemeProvider>
            <TooltipProvider>
                <App /> 
            </TooltipProvider>
        </ThemeProvider>
    </QueryClientProvider>,
);