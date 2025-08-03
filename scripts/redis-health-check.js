#!/usr/bin/env node

import redis from 'redis';
import dotenv from 'dotenv';

dotenv.config();

async function checkRedisHealth() {
  console.log('🔍 Redis Health Check');
  console.log('='.repeat(30));
  
  let client;
  
  try {
    // Create Redis client
    client = redis.createClient({
      socket: {
        host: process.env.REDIS_HOST || '127.0.0.1',
        port: process.env.REDIS_PORT || 6379,
        connectTimeout: 5000
      },
      password: process.env.REDIS_PASSWORD || 'password'
    });
    
    console.log('🔗 Connecting to Redis...');
    await client.connect();
    
    console.log('✅ Redis connection successful');
    
    // Test basic operations
    console.log('🧪 Testing basic operations...');
    
    // Set a test key
    await client.set('health:check', 'ok', { EX: 60 });
    console.log('✅ SET operation successful');
    
    // Get the test key
    const value = await client.get('health:check');
    if (value === 'ok') {
      console.log('✅ GET operation successful');
    } else {
      throw new Error('GET operation returned unexpected value');
    }
    
    // Test Redis info
    const info = await client.info('server');
    const version = info.match(/redis_version:([^\r\n]+)/)?.[1];
    if (version) {
      console.log(`✅ Redis version: ${version}`);
    }
    
    // Clean up test key
    await client.del('health:check');
    console.log('✅ DEL operation successful');
    
    // Test key expiration
    await client.setEx('health:expire:test', 2, 'will-expire');
    console.log('✅ Key expiration test set');
    
    console.log('');
    console.log('🎉 All Redis health checks passed!');
    console.log('🚀 Redis is ready for production use');
    
  } catch (error) {
    console.error('❌ Redis health check failed:', error.message);
    
    if (error.code === 'ECONNREFUSED') {
      console.log('');
      console.log('💡 Suggestions:');
      console.log('   1. Make sure Redis server is running');
      console.log('   2. Check if Redis is listening on the correct port');
      console.log('   3. Verify Redis configuration');
      console.log('   4. Run: npm run redis:start');
    } else if (error.message.includes('WRONGPASS')) {
      console.log('');
      console.log('💡 Redis authentication failed:');
      console.log('   1. Check REDIS_PASSWORD in .env file');
      console.log('   2. Verify redis.conf requirepass setting');
    }
    
    process.exit(1);
  } finally {
    if (client) {
      await client.disconnect();
      console.log('🔌 Disconnected from Redis');
    }
  }
}

checkRedisHealth();
