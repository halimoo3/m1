#!/usr/bin/env node

import { spawn } from 'child_process';
import { existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import redis from 'redis';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('🚀 CyberBet Project Startup Manager');
console.log('='.repeat(50));

// Paths
const projectRoot = join(__dirname, '..');
const redisDataDir = join(projectRoot, 'databases', 'redis', 'data');
const redisConfigPath = join(projectRoot, 'databases', 'redis', 'redis.conf');

// Create Redis data directory if it doesn't exist
if (!existsSync(redisDataDir)) {
  console.log('📂 Creating Redis data directory...');
  mkdirSync(redisDataDir, { recursive: true });
  console.log('✅ Redis data directory created');
}

// Function to check if Redis is already running
async function checkRedisRunning() {
  try {
    const testClient = redis.createClient({
      socket: {
        host: '127.0.0.1',
        port: 6379,
        connectTimeout: 2000
      },
      password: 'password'
    });
    
    await testClient.connect();
    await testClient.ping();
    await testClient.disconnect();
    return true;
  } catch (error) {
    return false;
  }
}

async function startRedisIfNeeded() {
  console.log('🔍 Checking Redis status...');
  
  const isRunning = await checkRedisRunning();
  if (isRunning) {
    console.log('✅ Redis server is already running');
    return null;
  }
  
  console.log('🔧 Starting Redis server...');
  
  if (!existsSync(redisConfigPath)) {
    console.log('❌ Redis config file not found, using default settings');
    return null;
  }
  
  // Start Redis server
  const redisServer = spawn('redis-server', [redisConfigPath], {
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: false
  });
  
  redisServer.stdout.on('data', (data) => {
    const output = data.toString();
    if (output.includes('Ready to accept connections')) {
      console.log('✅ Redis server started successfully');
    }
  });
  
  redisServer.stderr.on('data', (data) => {
    console.error('[Redis Error]:', data.toString());
  });
  
  redisServer.on('error', (error) => {
    if (error.code === 'ENOENT') {
      console.log('⚠️  Redis server not found, application will use fallback storage');
    } else {
      console.error('❌ Redis server error:', error.message);
    }
  });
  
  return redisServer;
}

async function startProject() {
  console.log('');
  console.log('📊 Initializing services...');
  
  // Start Redis if needed
  const redisProcess = await startRedisIfNeeded();
  
  // Give Redis a moment to fully start
  if (redisProcess) {
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  
  console.log('');
  console.log('🌐 Starting development server...');
  
  // Start the main development server
  const devServer = spawn('npm', ['run', 'dev'], {
    stdio: 'inherit',
    shell: true,
    cwd: projectRoot
  });
  
  devServer.on('error', (error) => {
    console.error('❌ Failed to start development server:', error.message);
    process.exit(1);
  });
  
  // Handle graceful shutdown
  const cleanup = () => {
    console.log('\n🛑 Shutting down services...');
    
    if (redisProcess) {
      redisProcess.kill('SIGTERM');
    }
    devServer.kill('SIGTERM');
    
    process.exit(0);
  };
  
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
  
  // Keep process alive
  process.stdin.resume();
}

// Start the project
startProject().catch((error) => {
  console.error('❌ Failed to start project:', error);
  process.exit(1);
});
