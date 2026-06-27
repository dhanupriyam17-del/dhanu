const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');

// Admin credentials
const ADMIN_USERNAME = 'admin';
const ADMIN_PASSWORD = 'adminpassword';
// Generate a simple secure token for the session
const ADMIN_TOKEN = crypto.createHash('sha256').update(ADMIN_PASSWORD + 'travel-world-salt-2026').digest('hex');

// Ensure database files exist
function initDatabase() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  // Pre-seed bookings.json if empty
  const bookingsPath = path.join(DATA_DIR, 'bookings.json');
  if (!fs.existsSync(bookingsPath)) {
    fs.writeFileSync(bookingsPath, JSON.stringify([], null, 2), 'utf8');
  }

  // Pre-seed reviews.json if empty
  const reviewsPath = path.join(DATA_DIR, 'reviews.json');
  if (!fs.existsSync(reviewsPath)) {
    const defaultReviews = [
      {
        id: "rev-1",
        packageId: "paris-france",
        customerName: "Sarah Miller",
        rating: 5,
        comment: "Paris was absolutely dreamlike! The Eiffel Tower visit and hotel Lumiere exceeded all our expectations.",
        createdAt: new Date().toISOString()
      },
      {
        id: "rev-2",
        packageId: "bali-indonesia",
        customerName: "Alex Mercer",
        rating: 4,
        comment: "Incredible beaches and amazing temple tour. Highly recommend the Ubud sanctuary stay!",
        createdAt: new Date().toISOString()
      }
    ];
    fs.writeFileSync(reviewsPath, JSON.stringify(defaultReviews, null, 2), 'utf8');
  }
}

initDatabase();

// Utility helper to read POST JSON bodies
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', err => reject(err));
  });
}

// Utility to verify admin token header
function checkAdminAuth(req) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return false;
  const token = authHeader.replace('Bearer ', '').trim();
  return token === ADMIN_TOKEN;
}

// Map file extensions to Content-Types
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp'
};

// Create the Server
const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
  const pathname = parsedUrl.pathname;

  console.log(`[${new Date().toISOString()}] ${req.method} ${pathname}`);

  // CORS headers for local convenience
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // --- API ROUTING ---
  
  // 1. GET /api/packages - fetch all packages
  if (req.method === 'GET' && pathname === '/api/packages') {
    try {
      const filePath = path.join(DATA_DIR, 'packages.json');
      if (fs.existsSync(filePath)) {
        const data = fs.readFileSync(filePath, 'utf8');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(data);
      } else {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Packages database file not found' }));
      }
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Internal Server Error reading packages' }));
    }
    return;
  }

  // 2. GET /api/bookings - fetch bookings (ADMIN ONLY)
  if (req.method === 'GET' && pathname === '/api/bookings') {
    if (!checkAdminAuth(req)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unauthorized: Admin access required' }));
      return;
    }

    try {
      const filePath = path.join(DATA_DIR, 'bookings.json');
      const data = fs.readFileSync(filePath, 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(data);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Internal Server Error reading bookings' }));
    }
    return;
  }

  // 3. POST /api/bookings - create a booking enquiry (PUBLIC)
  if (req.method === 'POST' && pathname === '/api/bookings') {
    try {
      const body = await parseBody(req);
      const {
        packageId,
        packageName,
        customerName,
        customerEmail,
        customerPhone,
        travelDate,
        travellers,
        totalPriceUSD,
        totalPriceINR,
        insuranceType
      } = body;

      if (!packageId || !customerName || !customerEmail || !customerPhone || !travelDate || !travellers) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Missing required booking fields' }));
        return;
      }

      const bookingsPath = path.join(DATA_DIR, 'bookings.json');
      const bookings = JSON.parse(fs.readFileSync(bookingsPath, 'utf8'));

      const newBooking = {
        id: 'BK-' + Date.now() + Math.floor(Math.random() * 1000),
        packageId,
        packageName,
        customerName,
        customerEmail,
        customerPhone,
        travelDate,
        travellers: parseInt(travellers, 10),
        totalPriceUSD: parseFloat(totalPriceUSD) || 0,
        totalPriceINR: parseFloat(totalPriceINR) || 0,
        insuranceType: insuranceType || 'Basic',
        status: 'Pending',
        createdAt: new Date().toISOString()
      };

      bookings.push(newBooking);
      fs.writeFileSync(bookingsPath, JSON.stringify(bookings, null, 2), 'utf8');

      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message: 'Booking submitted successfully!', booking: newBooking }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Internal Server Error processing booking' }));
    }
    return;
  }

  // 4. POST /api/bookings/update - update booking status or delete booking (ADMIN ONLY)
  if (req.method === 'POST' && pathname === '/api/bookings/update') {
    if (!checkAdminAuth(req)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unauthorized: Admin access required' }));
      return;
    }

    try {
      const body = await parseBody(req);
      const { bookingId, action, status } = body; // action: 'update_status' | 'delete'

      if (!bookingId || !action) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Missing bookingId or action' }));
        return;
      }

      const bookingsPath = path.join(DATA_DIR, 'bookings.json');
      let bookings = JSON.parse(fs.readFileSync(bookingsPath, 'utf8'));

      const index = bookings.findIndex(b => b.id === bookingId);
      if (index === -1) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Booking not found' }));
        return;
      }

      if (action === 'update_status') {
        if (!status) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Missing status value' }));
          return;
        }
        bookings[index].status = status;
        fs.writeFileSync(bookingsPath, JSON.stringify(bookings, null, 2), 'utf8');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ message: 'Booking status updated successfully', booking: bookings[index] }));
      } else if (action === 'delete') {
        bookings = bookings.filter(b => b.id !== bookingId);
        fs.writeFileSync(bookingsPath, JSON.stringify(bookings, null, 2), 'utf8');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ message: 'Booking deleted successfully' }));
      } else {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid action. Must be update_status or delete' }));
      }
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Internal Server Error updating booking' }));
    }
    return;
  }

  // 5. GET /api/reviews - get reviews (PUBLIC)
  if (req.method === 'GET' && pathname === '/api/reviews') {
    try {
      const reviewsPath = path.join(DATA_DIR, 'reviews.json');
      const data = fs.readFileSync(reviewsPath, 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(data);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Internal Server Error reading reviews' }));
    }
    return;
  }

  // 6. POST /api/reviews - submit a review (PUBLIC)
  if (req.method === 'POST' && pathname === '/api/reviews') {
    try {
      const body = await parseBody(req);
      const { packageId, customerName, rating, comment } = body;

      if (!packageId || !customerName || !rating || !comment) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Missing required review fields' }));
        return;
      }

      const reviewsPath = path.join(DATA_DIR, 'reviews.json');
      const reviews = JSON.parse(fs.readFileSync(reviewsPath, 'utf8'));

      const newReview = {
        id: 'rev-' + Date.now() + Math.floor(Math.random() * 100),
        packageId,
        customerName,
        rating: parseInt(rating, 10),
        comment,
        createdAt: new Date().toISOString()
      };

      reviews.unshift(newReview); // Put newest reviews first
      fs.writeFileSync(reviewsPath, JSON.stringify(reviews, null, 2), 'utf8');

      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message: 'Review posted successfully!', review: newReview }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Internal Server Error saving review' }));
    }
    return;
  }

  // 7. POST /api/login - Admin Authentication (PUBLIC)
  if (req.method === 'POST' && pathname === '/api/login') {
    try {
      const body = await parseBody(req);
      const { username, password } = body;

      if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          message: 'Login successful',
          token: ADMIN_TOKEN
        }));
      } else {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid username or password' }));
      }
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Internal Server Error during authentication' }));
    }
    return;
  }

  // 8. GET /api/verify - Verification of admin token validity
  if (req.method === 'GET' && pathname === '/api/verify') {
    if (checkAdminAuth(req)) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ valid: true }));
    } else {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ valid: false }));
    }
    return;
  }

  // --- STATIC FILE SERVING ---
  
  // Safe path resolution inside the public folder
  let safePath = path.normalize(pathname);
  if (safePath === '/' || safePath === '\\') {
    safePath = '/index.html';
  }

  let filePath = path.join(PUBLIC_DIR, safePath);

  // Security: Check for directory traversal attacks
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Forbidden: Directory Traversal Blocked');
    return;
  }

  // File checking and serving
  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      // Return 404, or let front-end handle SPA routing if desired
      res.writeHead(404, { 'Content-Type': 'text/html' });
      res.end('<h1>404 Not Found</h1><p>The requested URL was not found on this server.</p>');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, { 'Content-Type': contentType });
    const readStream = fs.createReadStream(filePath);
    readStream.pipe(res);
  });
});

// Start Server Listen
server.listen(PORT, () => {
  console.log(`----------------------------------------------------------------------`);
  console.log(` TRAVEL THE WORLD OF ADVENTURE SERVER LAUNCHED SUCCESSFULY!`);
  console.log(` Local URL: http://localhost:${PORT}`);
  console.log(` Protected Admin Panel: http://localhost:${PORT}/admin.html`);
  console.log(`----------------------------------------------------------------------`);
});
