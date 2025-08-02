#!/usr/bin/env node

import { spawn } from 'child_process';
import { existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('🚀 Redis Server Startup Script');
console.log('='.repeat(50));

// Ensure Redis data directory exists
const redisDataDir = join(__dirname, 'databases', 'redis', 'data');
const redisConfigPath = join(__dirname, 'databases', 'redis', 'redis.conf');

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

console.log('');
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
  console.log('💡 Press Ctrl+C to stop the server');
});

redisServer.on('error', (error) => {
  console.error('❌ Failed to start Redis server:', error.message);
  
  if (error.code === 'ENOENT') {
    console.log('');
    console.log('🛠️  Redis server not found. Please install Redis:');
    console.log('   • Ubuntu/Debian: sudo apt-get install redis-server');
    console.log('   • macOS: brew install redis');
    console.log('   • Windows: Download from https://redis.io/download');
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
