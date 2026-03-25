import React, { useRef, useState } from 'react';
import CanvasDraw from 'react-canvas-draw';
import { Box, Typography, Button, Slider } from '@mui/material';
import { styled } from '@mui/material/styles';

const StyledCanvas = styled(CanvasDraw)({
  border: '2px solid #e0e0e0',
  borderRadius: '8px',
  backgroundColor: '#ffffff',
  width: '100%',
  height: '200px'
});

export default function MouseGestureCanvas({ onComplete }) {
  const canvasRef = useRef(null);
  const [sensitivity, setSensitivity] = useState(50);
  const [isDrawing, setIsDrawing] = useState(false);

  const handleCanvasChange = () => {
    if (canvasRef.current) {
      const canvasData = canvasRef.current.getSaveData();
      console.log('Canvas data:', canvasData);
      
      // Extract points from the canvas data
      try {
        const data = JSON.parse(canvasData);
        if (data.lines && data.lines.length > 0) {
          const points = [];
          data.lines.forEach(line => {
            if (line.points && line.points.length > 0) {
              line.points.forEach(point => {
                points.push({ x: point.x, y: point.y });
              });
            }
          });
          
          if (points.length > 1) {
            console.log('Mouse gesture captured:', points);
            onComplete(points);
          }
        }
      } catch (error) {
        console.error('Error parsing canvas data:', error);
      }
    }
  };

  const handleClear = () => {
    if (canvasRef.current) {
      canvasRef.current.clear();
      console.log('Canvas cleared');
    }
  };

  const handleSensitivityChange = (event, newValue) => {
    setSensitivity(newValue);
  };

  return (
    <Box sx={{ textAlign: 'center' }}>
      <StyledCanvas
        ref={canvasRef}
        brushColor="#1a237e"
        brushRadius={2}
        canvasWidth={300}
        canvasHeight={200}
        onChange={handleCanvasChange}
        style={{ cursor: 'crosshair' }}
      />
      <Box sx={{ mt: 2, px: 2 }}>
        <Typography variant="body2" color="textSecondary" gutterBottom>
          Drawing Sensitivity
        </Typography>
        <Slider
          value={sensitivity}
          onChange={handleSensitivityChange}
          aria-labelledby="sensitivity-slider"
          min={0}
          max={100}
          valueLabelDisplay="auto"
          valueLabelFormat={(value) => `${value}%`}
        />
      </Box>
      <Box sx={{ mt: 2 }}>
        <Button
          variant="outlined"
          onClick={handleClear}
          sx={{
            color: '#1a237e',
            borderColor: '#1a237e',
            '&:hover': {
              borderColor: '#0d47a1',
              backgroundColor: 'rgba(26, 35, 126, 0.04)'
            }
          }}
        >
          Clear Drawing
        </Button>
      </Box>
      <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
        Draw your gesture pattern
      </Typography>
    </Box>
  );
}