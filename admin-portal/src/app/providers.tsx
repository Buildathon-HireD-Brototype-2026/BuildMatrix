import React, { ReactNode } from 'react';
import { ThemeProvider } from '../hooks/useTheme';
import { AuthProvider } from '../features/auth/authContext';

export interface AppProvidersProps {
  children: ReactNode;
}

export const AppProviders: React.FC<AppProvidersProps> = ({ children }) => {
  return (
    <ThemeProvider>
      <AuthProvider>
        {children}
      </AuthProvider>
    </ThemeProvider>
  );
};
