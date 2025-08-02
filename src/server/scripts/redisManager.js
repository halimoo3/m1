////////////////////////////////////////////////////////////////////////
// Redis Manager - Handles Redis initialization and fallback
////////////////////////////////////////////////////////////////////////

import { spawn } from 'child_process';
import { existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import redis from 'redis';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Paths
const projectRoot = join(__dirname, '..', '..', '..');
const redisDataDir = join(projectRoot, 'databases', 'redis', 'data');
const redisConfigPath = join(projectRoot, 'databases', 'redis', 'redis.conf');

let redisProcess = null;
let isRedisStartedByUs = false;

////////////////////////////////////////////////////////////////////////
// Utility Functions
////////////////////////////////////////////////////////////////////////

async function checkRedisRunning() {
  try {
    const testClient = redis.createClient({
      socket: {
        host: process.env.REDIS_HOST || '127.0.0.1',
        port: parseInt(process.env.REDIS_PORT) || 6379,
        connectTimeout: 2000
      },
      password: process.env.REDIS_PASSWORD
    });
    
    await testClient.connect();
    await testClient.ping();
    await testClient.disconnect();
    return true;
  } catch (error) {
    return false;
  }
}

function ensureRedisDataDirectory() {
  if (!existsSync(redisDataDir)) {
    console.log('[REDIS] Creating data directory...');
    mkdirSync(redisDataDir, { recursive: true });
    console.log('[REDIS] Data directory created successfully');
  }
}

////////////////////////////////////////////////////////////////////////
// Main Redis Management Functions
////////////////////////////////////////////////////////////////////////

async function startRedisIfNeeded() {
  console.log('[REDIS] Checking Redis status...');
  
  // Ensure data directory exists
  ensureRedisDataDirectory();
  
  // Check if Redis is already running
  const isRunning = await checkRedisRunning();
  if (isRunning) {
    console.log('[REDIS] Server is already running and accessible');
    return true;
  }
  
  // Check if Redis config exists
  if (!existsSync(redisConfigPath)) {
    console.log('[REDIS] Config file not found, skipping auto-start');
    return false;
  }
  
  console.log('[REDIS] Starting server automatically...');
  
  try {
    // Start Redis server
    redisProcess = spawn('redis-server', [redisConfigPath], {
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: false
    });
    
    isRedisStartedByUs = true;
    
    // Handle stdout
    redisProcess.stdout.on('data', (data) => {
      const output = data.toString();
      if (output.includes('Ready to accept connections')) {
        console.log('[REDIS] Server started successfully');
      }
    });
    
    // Handle stderr
    redisProcess.stderr.on('data', (data) => {
      const output = data.toString();
      if (!output.includes('Background saving')) {
        console.log('[REDIS] Message:', output.trim());
      }
    });
    
    // Handle process exit
    redisProcess.on('exit', (code, signal) => {
      if (code !== 0 && !signal) {
        console.log(`[REDIS] Process exited with code ${code}`);
      }
      isRedisStartedByUs = false;
    });
    
    redisProcess.on('error', (error) => {
      if (error.code === 'ENOENT') {
        console.log('[REDIS] Redis not installed, using fallback storage');
      } else {
        console.log('[REDIS] Error:', error.message);
      }
      isRedisStartedByUs = false;
    });
    
    // Wait a moment for Redis to start
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Verify it's running
    const isNowRunning = await checkRedisRunning();
    if (isNowRunning) {
      console.log('[REDIS] Auto-start successful, server is ready');
      return true;
    } else {
      console.log('[REDIS] Auto-start failed, falling back to in-memory storage');
      return false;
    }
    
  } catch (error) {
    console.log('[REDIS] Failed to auto-start:', error.message);
    return false;
  }
}

function stopRedisIfStartedByUs() {
  if (redisProcess && isRedisStartedByUs) {
    console.log('[REDIS] Stopping server started by application...');
    redisProcess.kill('SIGTERM');
    redisProcess = null;
    isRedisStartedByUs = false;
  }
}

////////////////////////////////////////////////////////////////////////
// Enhanced Redis Client Creation
////////////////////////////////////////////////////////////////////////

async function createRedisClient() {
  try {
    const client = redis.createClient({
      socket: {
        host: process.env.REDIS_HOST || '127.0.0.1',
        port: parseInt(process.env.REDIS_PORT) || 6379,
        connectTimeout: 5000,
        lazyConnect: true
      },
      password: process.env.REDIS_PASSWORD
    });
    
    // Add error handler
    client.on('error', (error) => {
      console.error('[REDIS] Client error:', error);
    });
    
    client.on('connect', () => {
      console.log('[REDIS] Client connected successfully');
    });
    
    client.on('ready', () => {
      console.log('[REDIS] Client ready for operations');
    });
    
    client.on('end', () => {
      console.log('[REDIS] Client connection ended');
    });
    
    await client.connect();
    
    // Test the connection
    await client.ping();
    
    return client;
  } catch (error) {
    console.error('[REDIS] Failed to create client:', error.message);
    throw error;
  }
}

////////////////////////////////////////////////////////////////////////
// Graceful Shutdown
////////////////////////////////////////////////////////////////////////

function setupGracefulShutdown() {
  const cleanup = () => {
    stopRedisIfStartedByUs();
  };
  
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
  process.on('exit', cleanup);
}

// Setup graceful shutdown
setupGracefulShutdown();

////////////////////////////////////////////////////////////////////////
// Exports
////////////////////////////////////////////////////////////////////////

export {
  startRedisIfNeeded,
  stopRedisIfStartedByUs,
  createRedisClient,
  checkRedisRunning,
  ensureRedisDataDirectory
};
