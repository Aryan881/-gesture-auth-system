const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

function normalizeGesture(gesture) {
  // Convert string to array if needed
  const points = typeof gesture === 'string' ? JSON.parse(gesture) : gesture;
  
  // Find bounding box
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  points.forEach(point => {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  });

  // Normalize points to 0-1 range
  const width = maxX - minX;
  const height = maxY - minY;
  const scale = Math.max(width, height);

  return points.map(point => ({
    x: (point.x - minX) / scale,
    y: (point.y - minY) / scale
  }));
}

function matchMouseGesture(saved, incoming) {
  const savedPoints = normalizeGesture(saved);
  const incomingPoints = normalizeGesture(incoming);

  // Ensure both gestures have the same number of points
  const numPoints = Math.min(savedPoints.length, incomingPoints.length);
  const step = Math.max(1, Math.floor(numPoints / 20)); // Sample 20 points

  let totalDiff = 0;
  let count = 0;

  for (let i = 0; i < numPoints; i += step) {
    const savedPoint = savedPoints[i];
    const incomingPoint = incomingPoints[i];
    
    const diff = Math.sqrt(
      Math.pow(savedPoint.x - incomingPoint.x, 2) +
      Math.pow(savedPoint.y - incomingPoint.y, 2)
    );
    
    totalDiff += diff;
    count++;
  }

  const avgDiff = totalDiff / count;
  return avgDiff < 0.5; // 50% threshold for matching (more lenient)
}

function normalizeHandGesture(landmarks) {
  // Convert to array if needed
  const points = Array.isArray(landmarks) ? landmarks : JSON.parse(landmarks);

  // Support both [x, y, z] arrays and {x, y, z} objects
  function getXYZ(point) {
    if (Array.isArray(point)) {
      return { x: point[0], y: point[1], z: point[2] };
    } else if (typeof point === 'object' && point !== null) {
      return { x: point.x, y: point.y, z: point.z };
    }
    throw new Error('Invalid landmark point format');
  }

  // Find center point (wrist)
  const wrist = getXYZ(points[0]);

  // Normalize all points relative to wrist
  return points.map(point => {
    const { x, y, z } = getXYZ(point);
    return {
      x: (x - wrist.x) / 100, // Scale down for better comparison
      y: (y - wrist.y) / 100,
      z: (z - wrist.z) / 100
    };
  });
}

function matchHandGesture(saved = [], incoming = []) {
  const savedPoints = normalizeHandGesture(saved);
  const incomingPoints = normalizeHandGesture(incoming);

  let totalDiff = 0;
  let count = 0;

  // Compare only key points (fingertips and joints)
  const keyPoints = [4, 8, 12, 16, 20]; // Fingertips
  keyPoints.forEach(index => {
    const savedPoint = savedPoints[index];
    const incomingPoint = incomingPoints[index];
    
    const diff = Math.sqrt(
      Math.pow(savedPoint.x - incomingPoint.x, 2) +
      Math.pow(savedPoint.y - incomingPoint.y, 2) +
      Math.pow(savedPoint.z - incomingPoint.z, 2)
    );
    
    totalDiff += diff;
    count++;
  });

  const avgDiff = totalDiff / count;
  return avgDiff < 0.3; // 30% threshold for matching
}

// Register
router.post('/register', async (req, res) => {
  try {
    console.log('Register request body:', req.body);
    const { username, email, password, mouseGestureData, handGestureLandmarks } = req.body;
    if (!username || !email || !password || !mouseGestureData || !handGestureLandmarks) {
      return res.status(400).json({ message: 'Missing required registration fields.' });
    }
    // Validate mouseGestureData
    let parsedMouseGesture;
    try {
      parsedMouseGesture = JSON.parse(mouseGestureData);
      if (!Array.isArray(parsedMouseGesture) || parsedMouseGesture.length === 0) {
        return res.status(400).json({ message: 'Invalid or empty mouse gesture data.' });
      }
    } catch (e) {
      return res.status(400).json({ message: 'Invalid mouse gesture data format.' });
    }
    // Validate handGestureLandmarks
    if (!Array.isArray(handGestureLandmarks) || handGestureLandmarks.length === 0) {
      return res.status(400).json({ message: 'Invalid or empty hand gesture landmarks.' });
    }

    // Check if user already exists
    let user = await User.findOne({ $or: [{ email }, { username }] });
    if (user) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create new user
    user = new User({
      username,
      email,
      password: hashedPassword,
      mouseGestureData,
      handGestureLandmarks
    });

    await user.save();
    console.log('User saved:', user);

    // Create JWT token
    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '1h' }
    );

    res.status(201).json({
      message: 'Registration successful',
      token
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    console.log('Login request body:', req.body);
    const { username, email, password, mouseGestureData, handGestureLandmarks } = req.body;

    // Find user
    const user = await User.findOne({ $or: [{ email }, { username }] });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Verify password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Verify mouse gesture
    const mouseGestureMatch = matchMouseGesture(user.mouseGestureData, mouseGestureData);
    console.log('Mouse gesture match:', mouseGestureMatch);
    if (!mouseGestureMatch) {
      return res.status(400).json({ message: 'Mouse gesture does not match' });
    }

    // Verify hand gesture
    const handGestureMatch = matchHandGesture(user.handGestureLandmarks, handGestureLandmarks);
    console.log('Hand gesture match:', handGestureMatch);
    if (!handGestureMatch) {
      return res.status(400).json({ message: 'Hand gesture does not match' });
    }

    // Create JWT token
    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '1h' }
    );

    res.json({
      message: 'Login successful',
      token
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Save gesture images during registration
router.post('/register-gesture-images', async (req, res) => {
  const { username, gestureImages } = req.body;
  if (!username || !gestureImages || !gestureImages.length) {
    return res.status(400).json({ message: 'Missing username or gesture images' });
  }
  // Find user and update gestureImages
  const user = await User.findOneAndUpdate(
    { username },
    { $set: { gestureImages } },
    { new: true }
  );
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json({ message: 'Gesture images saved' });
});

// Compare gesture images on login
function compareImages(images1, images2) {
  // Simple base64 string comparison (for demo)
  let matches = 0;
  let total = Math.min(images1.length, images2.length);
  for (let i = 0; i < total; i++) {
    if (images1[i] === images2[i]) matches++;
  }
  return total ? matches / total : 0;
}

router.post('/login-gesture-images', async (req, res) => {
  const { username, gestureImages } = req.body;
  if (!username || !gestureImages || !gestureImages.length) {
    return res.status(400).json({ message: 'Missing username or gesture images' });
  }
  const user = await User.findOne({ username });
  if (!user || !user.gestureImages) {
    return res.status(404).json({ message: 'User or gesture not found' });
  }
  const similarity = compareImages(user.gestureImages, gestureImages);
  res.json({ match: similarity });
});

module.exports = router;