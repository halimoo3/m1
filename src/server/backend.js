////////////////////////////////////////////////////////////////////////
//import { createRequire } from 'module';
//const require = createRequire(import.meta.url);
//
// const module = require('module');
////////////////////////////////////////////////////////////////////////

import dotenv from 'dotenv';
dotenv.config();

////////////////////////////////////////////////////////////////////////

import { createRequire } from 'module';
const require = createRequire(import.meta.url);
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import redis from 'redis';
import rateLimit from 'express-rate-limit';
import slowDown from 'express-slow-down';
import path from 'path';

import createAuthRouterSui from './routes/authSui.js';
import createAuthRouterCardano from './routes/authCardano.js';
import createAuthRouterBitcoin from './routes/authBitcoin.js';
import createAuthRouterEthereum from './routes/authEthereum.js';
import createAuthRouterAptos from './routes/authAptos.js';
import createAuthRouterSolana from './routes/authSolana.js';
import CreateProtectedRoutes from './routes/protected.js';
import CreateUnprotectedRoutes from './routes/unprotected.js';

import { initializeRedis } from './scripts/data.js'; // Import the data module
import { startRedisIfNeeded } from './scripts/redisManager.js'; // Import Redis manager
// import './scripts/websocketServer.js'; // Import the WebSocket server


// import './scripts/imagenAi.js'
// import './scripts/openAi.js';

////////////////////////////////////////////////////////////////////////

async function startServer() {
    // Try to start Redis automatically if needed
    await startRedisIfNeeded();

    // Initialize Redis from data module
    await initializeRedis();

    const app = express();
    const PORT_EXPRESS = process.env.PORT_EXPRESS;

    // General limiter
    const generalLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 150,
        message: "Too many authentication attempts. Please try again later.",
        standardHeaders: true,
        legacyHeaders: false,
    });

    // Specific limiter for auth routes
    const speedLimiter = slowDown({
        windowMs: 60 * 1000,       // 1 minute
        delayAfter: 25,            // Allow 50 requests per window
        delayMs: (used, req) => {  // Fixed delay per request over limit
            const delayAfter = req.slowDown.limit;
            return (used - delayAfter) * 500;
        },
    });

    app.use(generalLimiter);
    app.use(speedLimiter);
    app.use(helmet({
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'", "'unsafe-inline'"],
                objectSrc: ["'none'"],
                upgradeInsecureRequests: [],
            },
        },
    }));
    app.use(cors());
    app.use(express.json());
    // app.use((req, res, next) => {
    //     console.log(`[${req.method}] ${req.url} ${JSON.stringify(req.body)}`);
    //     next();
    // });
    // Redis setup - handle gracefully if not available
    let redisClient = null;
    let redisConnected = false;

    try {
        redisClient = redis.createClient({
            socket: {
                host: process.env.REDIS_HOST,
                port: process.env.REDIS_PORT,
            },
            password: process.env.REDIS_PASSWORD,
        });

        await redisClient.connect();
        redisConnected = true;
        console.log('Redis connected successfully');
    } catch (error) {
        console.error('Redis connection failed |', error);
        console.log('Continuing without Redis - some features may be limited');
        redisClient = null;
        redisConnected = false;
    }
    if (redisClient) {
        redisClient.on('error', (err) => console.error('Redis Client Error |', err));
    }
    const redisToUse = redisConnected ? redisClient : null;
    const unprotectedRoutes = CreateUnprotectedRoutes(redisToUse);
    const authRoutesSui = createAuthRouterSui(redisToUse);
    const authRoutesCardano = createAuthRouterCardano(redisToUse);
    const authRoutesBitcoin = createAuthRouterBitcoin(redisToUse);
    const authRoutesEthereum = createAuthRouterEthereum(redisToUse);
    const authRoutesAptos = createAuthRouterAptos(redisToUse);
    const authRoutesSolana = createAuthRouterSolana(redisToUse);
    app.use('/api', unprotectedRoutes);
    app.use('/api', authRoutesSui);
    app.use('/api', authRoutesCardano);
    app.use('/api', authRoutesBitcoin);
    app.use('/api', authRoutesEthereum);
    app.use('/api', authRoutesAptos);
    app.use('/api', authRoutesSolana);

    const protectedRoutes = CreateProtectedRoutes(redisToUse);
    app.use('/api', protectedRoutes);

    // Serve static files from the dist folder
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));

    app.use((req, res) => res.status(404).json({ error: 'Not found' }));

    app.use((err, req, res, next) => {
        console.error('Unhandled backend error:', err);
        res.status(500).json({ error: 'Internal server error' });
    });

    app.listen(PORT_EXPRESS, () => console.log(`Express running on port ${PORT_EXPRESS}`));
}

startServer();

////////////////////////////////////////////////////////////////////////
