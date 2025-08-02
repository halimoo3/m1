#!/usr/bin/env node

import { existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import redis from 'redis';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..');

console.log('🔍 CyberBet Project Setup Verification');
console.log('='.repeat(50));

let allChecksPass = true;

function checkPass(message) {
  console.log(`✅ ${message}`);
}

function checkFail(message) {
  console.log(`❌ ${message}`);
  allChecksPass = false;
}

function checkInfo(message) {
  console.log(`ℹ️  ${message}`);
}

// Environment Variables Check
console.log('\n📋 Environment Variables');
console.log('-'.repeat(30));

const requiredEnvVars = [
  'REDIS_URL', 'REDIS_HOST', 'REDIS_PORT', 'REDIS_PASSWORD',
  'JWT_SECRET', 'REFRESH_SECRET'
];

requiredEnvVars.forEach(envVar => {
  if (process.env[envVar]) {
    checkPass(`${envVar} is set`);
  } else {
    checkFail(`${envVar} is missing`);
  }
});

// File Structure Check
console.log('\n📁 File Structure');
console.log('-'.repeat(30));

const requiredFiles = [
  '.env',
  'package.json',
  'databases/redis/redis.conf',
  'databases/redis/data',
  'src/server/backend.js',
  'src/server/scripts/data.js',
  'src/server/scripts/redisManager.js',
  'scripts/start-redis.js',
  'scripts/redis-health-check.js'
];

requiredFiles.forEach(file => {
  const filePath = join(projectRoot, file);
  if (existsSync(filePath)) {
    checkPass(`${file} exists`);
  } else {
    checkFail(`${file} is missing`);
  }
});

// Package.json Scripts Check
console.log('\n📦 NPM Scripts');
console.log('-'.repeat(30));

try {
  const { readFileSync } = await import('fs');
  const packageJsonContent = readFileSync(join(projectRoot, 'package.json'), 'utf8');
  const packageJson = JSON.parse(packageJsonContent);
  const scripts = packageJson.scripts || {};

  const requiredScripts = [
    'dev', 'redis:start', 'redis:health', 'redis:docker:up'
  ];

  requiredScripts.forEach(script => {
    if (scripts[script]) {
      checkPass(`Script "${script}" is available`);
    } else {
      checkFail(`Script "${script}" is missing`);
    }
  });

} catch (error) {
  checkFail(`Could not read package.json: ${error.message}`);
}

// Redis Configuration Check
console.log('\n⚙️  Redis Configuration');
console.log('-'.repeat(30));

try {
  const redisConfigPath = join(projectRoot, 'databases/redis/redis.conf');
  if (existsSync(redisConfigPath)) {
    checkPass('Redis config file exists');
    checkInfo(`Config location: ${redisConfigPath}`);
  } else {
    checkFail('Redis config file missing');
  }
} catch (error) {
  checkFail('Redis config check failed');
}

// Dependencies Check
console.log('\n📚 Dependencies');
console.log('-'.repeat(30));

try {
  const { readFileSync } = await import('fs');
  const packageJsonContent = readFileSync(join(projectRoot, 'package.json'), 'utf8');
  const packageJson = JSON.parse(packageJsonContent);
  const deps = { ...packageJson.dependencies, ...packageJson.devDependencies };

  const redisDeps = ['redis', 'concurrently', 'dotenv'];

  redisDeps.forEach(dep => {
    if (deps[dep]) {
      checkPass(`${dep} is installed (${deps[dep]})`);
    } else {
      checkFail(`${dep} is missing`);
    }
  });

} catch (error) {
  checkFail(`Could not check dependencies: ${error.message}`);
}

// Final Summary
console.log('\n🎯 Setup Summary');
console.log('='.repeat(50));

if (allChecksPass) {
  checkPass('All setup checks passed!');
  console.log('');
  console.log('🚀 You can now start the project with:');
  console.log('   npm run dev         (with auto Redis start)');
  console.log('   npm run start       (unified startup)');
  console.log('   npm run redis:health (test Redis)');
  console.log('');
  console.log('🐳 Alternative with Docker:');
  console.log('   npm run redis:docker:up');
  console.log('   npm run dev:simple');
} else {
  checkFail('Some setup checks failed');
  console.log('');
  console.log('🛠️  Next steps:');
  console.log('   1. Fix the failed checks above');
  console.log('   2. Run "npm install" if dependencies are missing');
  console.log('   3. Check .env file configuration');
  console.log('   4. Ensure Redis is installed or use Docker');
}

console.log('');
console.log('📖 For detailed setup instructions, see:');
console.log('   databases/redis/README.md');
