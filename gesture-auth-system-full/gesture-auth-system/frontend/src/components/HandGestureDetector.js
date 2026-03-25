import React, { useRef, useEffect, useState } from 'react';
import * as handpose from '@tensorflow-models/handpose';
import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-backend-webgl';
import Webcam from 'react-webcam';
import { Box, Typography, Paper, Alert, CircularProgress, Button, LinearProgress } from '@mui/material';
import { styled } from '@mui/material/styles';

const StyledPaper = styled(Paper)(({ theme }) => ({
  padding: theme.spacing(2),
  backgroundColor: '#ffffff',
  borderRadius: '8px',
  overflow: 'hidden'
}));

const StyledWebcam = styled(Webcam)({
  width: '100%',
  height: 'auto',
  borderRadius: '8px',
  transform: 'scaleX(-1)'
});

const StatusIndicator = styled(Box)(({ theme, isDetected }) => ({
  width: '20px',
  height: '20px',
  borderRadius: '50%',
  backgroundColor: isDetected ? '#4caf50' : '#f44336',
  margin: '10px auto',
  boxShadow: '0 0 10px rgba(0,0,0,0.2)',
  transition: 'background-color 0.3s ease'
}));

const RecordingIndicator = styled(Box)(({ theme }) => ({
  width: '12px',
  height: '12px',
  borderRadius: '50%',
  backgroundColor: '#f44336',
  margin: '0 8px',
  animation: 'pulse 1.5s infinite',
  '@keyframes pulse': {
    '0%': {
      transform: 'scale(1)',
      opacity: 1
    },
    '50%': {
      transform: 'scale(1.2)',
      opacity: 0.7
    },
    '100%': {
      transform: 'scale(1)',
      opacity: 1
    }
  }
}));

// Add a canvas overlay for drawing landmarks
const OverlayCanvas = styled('canvas')({
  position: 'absolute',
  top: 0,
  left: 0,
  pointerEvents: 'none',
  width: 300,
  height: 200,
  zIndex: 2
});

export default function HandGestureDetector({ onDetect, mode = 'register', userInfo = {} }) {
  const webcamRef = useRef(null);
  const [model, setModel] = useState(null);
  const [error, setError] = useState('');
  const [isModelLoading, setIsModelLoading] = useState(true);
  const [isHandDetected, setIsHandDetected] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedGestures, setRecordedGestures] = useState([]);
  const [confidence, setConfidence] = useState(0);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [recordingTime, setRecordingTime] = useState(0);
  const [cameraError, setCameraError] = useState('');
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [minSamples] = useState(3);
  const [maxSamples] = useState(3);
  const [recordingProgress, setRecordingProgress] = useState(0);
  const [detectionMessage, setDetectionMessage] = useState('Position your hand in front of the camera');
  const [lastSampleTime, setLastSampleTime] = useState(0);
  const [sampleInterval] = useState(200);
  const [sampleFlash, setSampleFlash] = useState(false);
  const overlayRef = useRef(null);

  useEffect(() => {
    const loadModel = async () => {
      try {
        setLoadingProgress(10);
        await tf.setBackend('webgl');
        setLoadingProgress(30);
        await tf.ready();
        setLoadingProgress(50);
        
        const handposeModel = await handpose.load({
          maxHands: 1,
          detectionConfidence: 0.1 // Lowered further
        });
        setLoadingProgress(100);
        setModel(handposeModel);
        setIsModelLoading(false);
      } catch (err) {
        console.error('Error loading model:', err);
        setError('Failed to load hand detection model. Please check your webcam permissions and refresh the page.');
        setIsModelLoading(false);
      }
    };

    loadModel();
  }, []);

  const handleUserMedia = () => {
    setCameraError('');
    setIsCameraReady(true);
  };

  const handleUserMediaError = (err) => {
    console.error('Camera error:', err);
    setCameraError('Failed to access camera. Please check your camera permissions and make sure no other application is using it.');
    setIsCameraReady(false);
  };

  useEffect(() => {
    let detectionInterval;
    let recordingInterval;

    const drawLandmarks = (landmarks) => {
      const canvas = overlayRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (landmarks && landmarks.length) {
        ctx.strokeStyle = '#00FF00';
        ctx.lineWidth = 2;
        for (let i = 0; i < landmarks.length; i++) {
          const [x, y] = Array.isArray(landmarks[i]) ? landmarks[i] : [landmarks[i].x, landmarks[i].y];
          ctx.beginPath();
          ctx.arc(x * (canvas.width / 300), y * (canvas.height / 200), 4, 0, 2 * Math.PI);
          ctx.fillStyle = '#00FF00';
          ctx.fill();
        }
      }
    };

    const detectHand = async () => {
      if (model && webcamRef.current && webcamRef.current.video.readyState === 4) {
        try {
          const video = webcamRef.current.video;
          const predictions = await model.estimateHands(video);
          let detected = false;
          let landmarks = null;
          let confidenceVal = 0;
          if (predictions.length > 0) {
            landmarks = predictions[0].landmarks;
            confidenceVal = predictions[0].confidence || 0;
            // Use presence of landmarks for detection
            detected = Array.isArray(landmarks) && landmarks.length > 0;
            // Draw landmarks for debug
            drawLandmarks(landmarks);
            // Log for debug
            console.log('Hand detected:', detected, 'Confidence:', confidenceVal, 'Landmarks:', landmarks);
          } else {
            setConfidence(0);
            drawLandmarks([]);
            console.log('No hand detected');
          }
          setConfidence(confidenceVal);
          setIsHandDetected(detected);
          setDetectionMessage(detected ? 'Hand detected! You can start recording' : 'Position your hand in front of the camera');
          if (isRecording) {
            const currentTime = Date.now();
            if (detected && currentTime - lastSampleTime >= 800) {
              const landmarkObjs = landmarks.map(([x, y, z]) => ({ x, y, z }));
              setRecordedGestures(prev => {
                const newGestures = [...prev, landmarkObjs];
                const progress = Math.min(100, (newGestures.length / maxSamples) * 100);
                setRecordingProgress(progress);
                setSampleFlash(true);
                setTimeout(() => setSampleFlash(false), 200);
                // Debug log for recording
                console.log('Sample recorded:', landmarkObjs);
                return newGestures;
              });
              setLastSampleTime(currentTime);
            } else if (!detected) {
              setDetectionMessage('Hand not detected! Please keep your hand visible during recording.');
              // Debug log for not recording
              console.log('Sample NOT recorded: hand not detected or not enough time elapsed.');
            }
          } else if (!isRecording && detected && landmarks) {
            onDetect(landmarks.map(([x, y, z]) => ({ x, y, z })));
          }
        } catch (err) {
          console.error('Error detecting hand:', err);
          setIsHandDetected(false);
          setConfidence(0);
          setDetectionMessage('Error detecting hand. Please try again');
        }
      }
    };

    if (model && !isModelLoading && isCameraReady) {
      detectionInterval = setInterval(detectHand, 50);  // Increased detection frequency
    }

    if (isRecording) {
      recordingInterval = setInterval(() => {
        setRecordingTime(prev => prev + 0.2); // show tenths of a second
      }, sampleInterval);
    }

    return () => {
      if (detectionInterval) {
        clearInterval(detectionInterval);
      }
      if (recordingInterval) {
        clearInterval(recordingInterval);
      }
    };
  }, [model, isModelLoading, onDetect, isRecording, isCameraReady, maxSamples, sampleInterval, lastSampleTime]);

  const handleStartRecording = () => {
    setIsRecording(true);
    setRecordedGestures([]);
    setRecordingTime(0);
    setRecordingProgress(0);
    setLastSampleTime(0);
    setDetectionMessage('Recording in progress...');
  };

  const handleStopRecording = async () => {
    setIsRecording(false);
    if (recordedGestures.length >= minSamples) {
      // Calculate average gesture from recorded samples
      const avgGesture = recordedGestures.reduce((acc, gesture) => {
        return gesture.map((point, i) => ({
          x: (acc[i]?.x || 0) + point[0] / recordedGestures.length,
          y: (acc[i]?.y || 0) + point[1] / recordedGestures.length,
          z: (acc[i]?.z || 0) + point[2] / recordedGestures.length
        }));
      }, []);
      onDetect(avgGesture);
      setDetectionMessage(`Successfully recorded ${recordedGestures.length} samples!`);
    } else {
      setError(`Please record at least ${minSamples} samples for better accuracy`);
      setDetectionMessage('Recording failed. Please try again');
    }
    setRecordingTime(0);
    setRecordingProgress(0);
  };

  return (
    <Box sx={{ textAlign: 'center', position: 'relative', width: 300, margin: '0 auto' }}>
      <StyledPaper elevation={2} style={sampleFlash ? { border: '3px solid #4caf50' } : {}}>
        <Box sx={{ position: 'relative', width: 300, height: 200 }}>
          <StyledWebcam
            ref={webcamRef}
            style={{ width: 300, height: 200 }}
            screenshotFormat="image/jpeg"
            videoConstraints={{
              width: 300,
              height: 200,
              facingMode: "user"
            }}
            onUserMedia={handleUserMedia}
            onUserMediaError={handleUserMediaError}
            mirrored={true}
          />
          <OverlayCanvas ref={overlayRef} width={300} height={200} />
        </Box>
        {!isModelLoading && (
          <Box sx={{ mt: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1 }}>
            <StatusIndicator isDetected={isHandDetected} />
              <Typography variant="body2" color={isHandDetected ? "success.main" : "error.main"} sx={{ ml: 1 }}>
                {detectionMessage}
            </Typography>
            </Box>
            <Typography variant="body2" color="textSecondary">
              Confidence: {Math.round(confidence * 100)}%
            </Typography>
            {isRecording && (
              <>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mt: 1 }}>
                  <RecordingIndicator />
                  <Typography variant="body2" color="error">
                    Recording: {recordingTime.toFixed(1)}s
                </Typography>
                </Box>
                <Box sx={{ mt: 1, px: 2 }}>
                  <LinearProgress 
                    variant="determinate" 
                    value={recordingProgress} 
                    sx={{ height: 8, borderRadius: 4 }}
                  />
                  <Typography variant="caption" color="textSecondary" sx={{ mt: 0.5 }}>
                    Samples: {recordedGestures.length}/{minSamples}
                </Typography>
                </Box>
                {recordedGestures.length >= minSamples && (
                  <Typography variant="h6" color="success.main" sx={{ mt: 1 }}>Done!</Typography>
                )}
              </>
            )}
            {!isRecording ? (
              <Button
                variant="contained"
                onClick={handleStartRecording}
                sx={{ mt: 1 }}
              >
                Start Recording Gesture
              </Button>
            ) : (
              <Button
                variant="contained"
                color="secondary"
                onClick={handleStopRecording}
                sx={{ mt: 1 }}
              >
                Stop Recording
              </Button>
            )}
          </Box>
        )}
      </StyledPaper>
      {isModelLoading && (
        <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <CircularProgress variant="determinate" value={loadingProgress} size={40} sx={{ mb: 1 }} />
          <Typography variant="body2" color="textSecondary">
            Loading hand detection model... {loadingProgress}%
          </Typography>
        </Box>
      )}
      {error && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {error}
        </Alert>
      )}
      {cameraError && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {cameraError}
        </Alert>
      )}
    </Box>
  );
}