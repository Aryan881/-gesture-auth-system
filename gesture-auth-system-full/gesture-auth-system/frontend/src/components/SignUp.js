import React, { useState } from 'react';
import { 
  Container, 
  Paper, 
  Typography, 
  Box, 
  Button, 
  TextField,
  Grid,
  Card,
  CardContent,
  Alert,
  Stepper,
  Step,
  StepLabel
} from '@mui/material';
import { styled } from '@mui/material/styles';
import axios from 'axios';
import MouseGestureCanvas from './MouseGestureCanvas';
import HandGestureDetector from './HandGestureDetector';

const StyledPaper = styled(Paper)(({ theme }) => ({
  padding: theme.spacing(4),
  marginTop: theme.spacing(4),
  backgroundColor: '#f8f9fa',
  borderRadius: '15px',
  boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)'
}));

const steps = ['Account Details', 'Mouse Gesture', 'Hand Gesture'];

export default function SignUp() {
  const [activeStep, setActiveStep] = useState(0);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [mouseGesture, setMouseGesture] = useState(null);
  const [handGesture, setHandGesture] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleMouseGestureComplete = (gestureData) => {
    console.log('Mouse gesture received in SignUp:', gestureData);
    setMouseGesture(gestureData);
  };

  const handleHandGestureComplete = (gestureData) => {
    console.log('Hand gesture received in SignUp:', gestureData);
    setHandGesture(gestureData);
  };

  const handleNext = () => {
    if (activeStep === 0) {
      if (!formData.username || !formData.email || !formData.password || !formData.confirmPassword) {
        setError('All fields are required');
        return;
      }
      if (formData.password !== formData.confirmPassword) {
        setError('Passwords do not match');
        return;
      }
    }
    setError('');
    setActiveStep((prevStep) => prevStep + 1);
  };

  const handleBack = () => {
    setActiveStep((prevStep) => prevStep - 1);
  };

  const handleSubmit = async () => {
    try {
      console.log('Current mouseGesture state:', mouseGesture);
      console.log('Current handGesture state:', handGesture);
      
      // Validate that both gestures are captured
      if (!mouseGesture) {
        setError('Please draw a mouse gesture first');
        return;
      }
      if (!handGesture) {
        setError('Please record a hand gesture first');
        return;
      }
      
      // Debug log
      console.log('Registering with:', {
        username: formData.username,
        email: formData.email,
        password: formData.password,
        mouseGestureData: mouseGesture,
        handGestureLandmarks: handGesture
      });
      await axios.post('http://localhost:5000/api/auth/register', {
        username: formData.username,
        email: formData.email,
        password: formData.password,
        mouseGestureData: JSON.stringify(mouseGesture),
        handGestureLandmarks: handGesture.flat()
      });
      setSuccess('Step 3 completed! Registration successful! You can now login.');
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
      setSuccess('');
    }
  };

  const getStepContent = (step) => {
    switch (step) {
      case 0:
        return (
          <Grid container spacing={3}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Username"
                name="username"
                value={formData.username}
                onChange={handleInputChange}
                required
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                required
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Password"
                name="password"
                type="password"
                value={formData.password}
                onChange={handleInputChange}
                required
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Confirm Password"
                name="confirmPassword"
                type="password"
                value={formData.confirmPassword}
                onChange={handleInputChange}
                required
              />
            </Grid>
          </Grid>
        );
      case 1:
        return (
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Draw your mouse gesture pattern
              </Typography>
              <MouseGestureCanvas onComplete={handleMouseGestureComplete} />
              {mouseGesture && (
                <Alert severity="success" sx={{ mt: 2 }}>
                  Mouse gesture captured! You can proceed to the next step.
                </Alert>
              )}
            </CardContent>
          </Card>
        );
      case 2:
        return (
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Record your hand gesture
              </Typography>
              <HandGestureDetector onDetect={handleHandGestureComplete} />
            </CardContent>
          </Card>
        );
      default:
        return 'Unknown step';
    }
  };

  return (
    <Container maxWidth="md">
      <Box sx={{ my: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom align="center" sx={{ 
          fontWeight: 'bold',
          color: '#1a237e',
          mb: 4
        }}>
          Create Account
        </Typography>

        <StyledPaper elevation={3}>
          <Stepper activeStep={activeStep} sx={{ mb: 4 }}>
            {steps.map((label) => (
              <Step key={label}>
                <StepLabel>{label}</StepLabel>
              </Step>
            ))}
          </Stepper>

          {getStepContent(activeStep)}

          <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 4 }}>
            <Button
              disabled={activeStep === 0}
              onClick={handleBack}
              variant="outlined"
              sx={{ color: '#1a237e', borderColor: '#1a237e' }}
            >
              Back
            </Button>
            <Button
              variant="contained"
              onClick={activeStep === steps.length - 1 ? handleSubmit : handleNext}
              sx={{
                backgroundColor: '#1a237e',
                '&:hover': { backgroundColor: '#0d47a1' }
              }}
            >
              {activeStep === steps.length - 1 ? 'Sign Up' : 'Next'}
            </Button>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
          
          {success && (
            <Alert severity="success" sx={{ mt: 2 }}>
              {success}
            </Alert>
          )}
        </StyledPaper>
      </Box>
    </Container>
  );
} 