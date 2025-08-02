#!/usr/bin/env node

import { spawn } from 'child_process';
import { existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import redis from 'redis';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('🚀 Redis Server Manager');
console.log('='.repeat(50));

// Paths
const projectRoot = join(__dirname, '..');
const redisDataDir = join(projectRoot, 'databases', 'redis', 'data');
const redisConfigPath = join(projectRoot, 'databases', 'redis', 'redis.conf');

console.log(`📁 Redis data directory: ${redisDataDir}`);
console.log(`⚙️  Redis config file: ${redisConfigPath}`);

// Create data directory if it doesn't exist
if (!existsSync(redisDataDir)) {
  console.log('📂 Creating Redis data directory...');
  mkdirSync(redisDataDir, { recursive: true });
  console.log('✅ Redis data directory created');
} else {
  console.log('✅ Redis data directory exists');
}

// Check if config file exists
if (!existsSync(redisConfigPath)) {
  console.log('❌ Redis config file not found');
  console.log('💡 Please ensure databases/redis/redis.conf exists');
  process.exit(1);
} else {
  console.log('✅ Redis config file found');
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

async function startRedis() {
  console.log('');
  console.log('🔍 Checking if Redis is already running...');
  
  const isRunning = await checkRedisRunning();
  if (isRunning) {
    console.log('✅ Redis server is already running and accessible');
    console.log('🌐 Server available at: redis://127.0.0.1:6379');
    console.log('🔑 Authentication: Required (password: password)');
    return;
  }
  
  console.log('🔧 Starting Redis server...');
  
  // Start Redis server with config
  const redisServer = spawn('redis-server', [redisConfigPath], {
    stdio: 'inherit',
    detached: false
  });
  
  // Handle server events
  redisServer.on('spawn', () => {
    console.log('✅ Redis server process spawned successfully');
    console.log('🌐 Server should be available at: redis://127.0.0.1:6379');
    console.log('🔑 Authentication: Required (password: password)');
    console.log('');
    console.log('🏃 Redis server is now running...');
  });
  
  redisServer.on('error', (error) => {
    console.error('❌ Failed to start Redis server:', error.message);
    
    if (error.code === 'ENOENT') {
      console.log('');
      console.log('🛠️  Redis server not found. Please install Redis:');
      console.log('   • Ubuntu/Debian: sudo apt-get install redis-server');
      console.log('   • macOS: brew install redis');
      console.log('   • Windows: Download from https://redis.io/download');
      console.log('   • Docker: docker run -d -p 6379:6379 redis:latest');
    }
    
    process.exit(1);
  });
  
  redisServer.on('exit', (code, signal) => {
    if (signal) {
      console.log(`\n🛑 Redis server terminated by signal: ${signal}`);
    } else {
      console.log(`\n🔚 Redis server exited with code: ${code}`);
    }
    
    if (code === 0) {
      console.log('✅ Redis server shut down gracefully');
    } else {
      console.log('❌ Redis server shut down unexpectedly');
    }
  });
  
  // Handle process termination
  process.on('SIGINT', () => {
    console.log('\n🛑 Received SIGINT, shutting down Redis server...');
    redisServer.kill('SIGTERM');
  });
  
  process.on('SIGTERM', () => {
    console.log('\n🛑 Received SIGTERM, shutting down Redis server...');
    redisServer.kill('SIGTERM');
  });
  
  // Keep process alive
  process.stdin.resume();
}

// Start Redis
startRedis().catch(console.error);
