import React, { useState } from 'react';
import axios from 'axios';
import { 
  Container, 
  Paper, 
  Typography, 
  Box, 
  Button, 
  Alert,
  Grid,
  Card,
  CardContent,
  Divider
} from '@mui/material';
import { styled } from '@mui/material/styles';
import MouseGestureCanvas from './components/MouseGestureCanvas';
import HandGestureDetector from './components/HandGestureDetector';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import SignIn from './components/SignIn';
import SignUp from './components/SignUp';

const StyledPaper = styled(Paper)(({ theme }) => ({
  padding: theme.spacing(4),
  marginTop: theme.spacing(4),
  backgroundColor: '#f8f9fa',
  borderRadius: '15px',
  boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)'
}));

const StyledCard = styled(Card)(({ theme }) => ({
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
  backgroundColor: '#ffffff',
  borderRadius: '10px',
  boxShadow: '0 2px 4px rgba(0, 0, 0, 0.05)'
}));

const theme = createTheme({
  palette: {
    primary: {
      main: '#1a237e',
    },
    background: {
      default: '#f5f5f5',
    },
  },
  typography: {
    fontFamily: '"Roboto", "Helvetica", "Arial", sans-serif',
  },
});

export default function App() {
  const [mouseGesture, setMouseGesture] = useState(null);
  const [handGesture, setHandGesture] = useState(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const handleLogin = async () => {
    try {
      setError('');
      const res = await axios.post('http://localhost:5000/api/auth/login', {
        username: 'demoUser',
        mouseGestureData: JSON.stringify(mouseGesture),
        handGestureLandmarks: handGesture.flat()
      });
      setStatus(res.data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Server error');
    }
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <Routes>
          <Route path="/signin" element={<SignIn />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/" element={<Navigate to="/signin" replace />} />
        </Routes>
      </BrowserRouter>
      <Container maxWidth="md">
        <Box sx={{ my: 4, textAlign: 'center' }}>
          <Typography variant="h3" component="h1" gutterBottom sx={{ 
            fontWeight: 'bold',
            color: '#1a237e',
            mb: 4
          }}>
            Gesture Authentication
          </Typography>
          
          <StyledPaper elevation={3}>
            <Grid container spacing={4}>
              <Grid item xs={12} md={6}>
                <StyledCard>
                  <CardContent>
                    <Typography variant="h6" gutterBottom sx={{ color: '#1a237e' }}>
                      Mouse Gesture
                    </Typography>
                    <MouseGestureCanvas onComplete={setMouseGesture} />
                  </CardContent>
                </StyledCard>
              </Grid>
              
              <Grid item xs={12} md={6}>
                <StyledCard>
                  <CardContent>
                    <Typography variant="h6" gutterBottom sx={{ color: '#1a237e' }}>
                      Hand Gesture
                    </Typography>
                    <HandGestureDetector onDetect={setHandGesture} />
                  </CardContent>
                </StyledCard>
              </Grid>
            </Grid>

            <Box sx={{ mt: 4, textAlign: 'center' }}>
              <Button
                variant="contained"
                size="large"
                onClick={handleLogin}
                disabled={!mouseGesture || !handGesture}
                sx={{
                  backgroundColor: '#1a237e',
                  '&:hover': {
                    backgroundColor: '#0d47a1'
                  },
                  px: 4,
                  py: 1.5
                }}
              >
                Login with Gestures
              </Button>
            </Box>

            {status && (
              <Alert severity="success" sx={{ mt: 2 }}>
                {status}
              </Alert>
            )}
            
            {error && (
              <Alert severity="error" sx={{ mt: 2 }}>
                {error}
              </Alert>
            )}
          </StyledPaper>
        </Box>
      </Container>
    </ThemeProvider>
  );
}