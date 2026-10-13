import React, { ReactNode } from 'react';
import { AuthProvider } from '../features/auth/authContext';
import { ThemeProvider } from '../hooks/useTheme';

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
