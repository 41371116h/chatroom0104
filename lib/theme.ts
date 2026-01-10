import { createTheme } from '@mui/material/styles';

// 精緻的配色方案 - 使用現代藍綠色調
export const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#0ea5e9', // 天空藍
      light: '#38bdf8',
      dark: '#0284c7',
      contrastText: '#ffffff',
    },
    secondary: {
      main: '#06b6d4', // 青色作為強調
      light: '#22d3ee',
      dark: '#0891b2',
      contrastText: '#ffffff',
    },
    success: {
      main: '#10b981',
      light: '#34d399',
      dark: '#059669',
    },
    error: {
      main: '#ef4444',
      light: '#f87171',
      dark: '#dc2626',
    },
    warning: {
      main: '#f59e0b',
      light: '#fbbf24',
      dark: '#d97706',
    },
    info: {
      main: '#3b82f6',
      light: '#60a5fa',
      dark: '#2563eb',
    },
    background: {
      default: '#0f172a',
      paper: '#1e293b',
    },
    text: {
      primary: '#f8fafc',
      secondary: '#cbd5e1',
    },
  },
  typography: {
    fontFamily: [
      '-apple-system',
      'BlinkMacSystemFont',
      '"Segoe UI"',
      'Roboto',
      '"Helvetica Neue"',
      'Arial',
      'sans-serif',
      '"Noto Sans TC"',
      '"Microsoft JhengHei"',
    ].join(','),
    h1: {
      fontWeight: 700,
      fontSize: '2.5rem',
    },
    h2: {
      fontWeight: 700,
      fontSize: '2rem',
    },
    h3: {
      fontWeight: 600,
      fontSize: '1.75rem',
    },
    h4: {
      fontWeight: 600,
      fontSize: '1.5rem',
    },
    h5: {
      fontWeight: 600,
      fontSize: '1.25rem',
    },
    h6: {
      fontWeight: 600,
      fontSize: '1rem',
    },
    button: {
      textTransform: 'none', // 不要全部大寫
      fontWeight: 600,
    },
  },
  shape: {
    borderRadius: 12, // 更圓潤的邊角
  },
  shadows: [
    'none',
    '0px 2px 4px rgba(0,0,0,0.05)',
    '0px 4px 6px rgba(0,0,0,0.07)',
    '0px 6px 10px rgba(0,0,0,0.08)',
    '0px 8px 14px rgba(0,0,0,0.09)',
    '0px 10px 18px rgba(0,0,0,0.10)',
    '0px 12px 22px rgba(0,0,0,0.11)',
    '0px 14px 26px rgba(0,0,0,0.12)',
    '0px 16px 30px rgba(0,0,0,0.13)',
    '0px 18px 34px rgba(0,0,0,0.14)',
    '0px 20px 38px rgba(0,0,0,0.15)',
    '0px 22px 42px rgba(0,0,0,0.16)',
    '0px 24px 46px rgba(0,0,0,0.17)',
    '0px 26px 50px rgba(0,0,0,0.18)',
    '0px 28px 54px rgba(0,0,0,0.19)',
    '0px 30px 58px rgba(0,0,0,0.20)',
    '0px 32px 62px rgba(0,0,0,0.21)',
    '0px 34px 66px rgba(0,0,0,0.22)',
    '0px 36px 70px rgba(0,0,0,0.23)',
    '0px 38px 74px rgba(0,0,0,0.24)',
    '0px 40px 78px rgba(0,0,0,0.25)',
    '0px 42px 82px rgba(0,0,0,0.26)',
    '0px 44px 86px rgba(0,0,0,0.27)',
    '0px 46px 90px rgba(0,0,0,0.28)',
    '0px 48px 94px rgba(0,0,0,0.29)',
  ],
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          padding: '10px 24px',
          fontSize: '0.95rem',
          boxShadow: 'none',
          '&:hover': {
            boxShadow: '0px 4px 12px rgba(99, 102, 241, 0.25)',
          },
        },
        contained: {
          '&:hover': {
            boxShadow: '0px 6px 16px rgba(99, 102, 241, 0.3)',
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          boxShadow: '0px 4px 20px rgba(0, 0, 0, 0.08)',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
        elevation1: {
          boxShadow: '0px 2px 8px rgba(0, 0, 0, 0.06)',
        },
        elevation2: {
          boxShadow: '0px 4px 12px rgba(0, 0, 0, 0.08)',
        },
        elevation3: {
          boxShadow: '0px 6px 16px rgba(0, 0, 0, 0.1)',
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: 10,
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 8,
        },
      },
    },
  },
});
