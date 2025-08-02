# Redis Setup for CyberBet Project

This directory contains Redis configuration and data for the CyberBet application.

## Quick Start

### Option 1: Automatic Startup (Recommended)
```bash
npm run dev
```
This will automatically start Redis along with the development server.

### Option 2: Docker (Alternative)
```bash
npm run redis:docker:up
npm run dev:simple
```

### Option 3: Manual Redis Management
```bash
# Start Redis manually
npm run redis:start

# In another terminal, start the app
npm run dev:simple
```

## Health Check

To verify Redis is working correctly:
```bash
npm run redis:health
```

## Configuration

### Redis Settings (redis.conf)
- **Host**: 127.0.0.1
- **Port**: 6379
- **Password**: password
- **Data Directory**: `databases/redis/data/`
- **Persistence**: Enabled (RDB + AOF)
- **Memory Policy**: allkeys-lru

### Environment Variables (.env)
```
REDIS_URL=redis://127.0.0.1:6379
REDIS_PORT=6379
REDIS_PASSWORD=password
REDIS_USERNAME=default
REDIS_DB=0
REDIS_HOST=127.0.0.1
```

## Application Features Using Redis

The application uses Redis for:

1. **Session Management**: User authentication tokens and session data
2. **Rate Limiting**: API request throttling
3. **Caching**: Temporary data storage for performance
4. **Pub/Sub**: Real-time communication (if implemented)

## Fallback Behavior

If Redis is not available, the application will:
- Use in-memory storage as fallback
- Continue functioning with limited features
- Log warnings about Redis unavailability
- Session data will not persist between server restarts

## Troubleshooting

### Redis Not Starting
1. Check if Redis is installed:
   ```bash
   redis-server --version
   ```

2. Install Redis if needed:
   - **Ubuntu/Debian**: `sudo apt-get install redis-server`
   - **macOS**: `brew install redis`
   - **Windows**: Download from https://redis.io/download
   - **Docker**: `npm run redis:docker:up`

### Connection Issues
1. Run health check: `npm run redis:health`
2. Check if Redis is running: `redis-cli -a password ping`
3. Verify configuration in `.env` file
4. Check firewall settings (port 6379)

### Performance Issues
- Monitor memory usage: `redis-cli -a password info memory`
- Check active connections: `redis-cli -a password info clients`
- Review persistence settings in `redis.conf`

## Data Persistence

- **RDB Snapshots**: Saved every 15 minutes if 1+ keys changed
- **AOF (Append Only File)**: Real-time command logging
- **Data Location**: `databases/redis/data/`

## Security

- Password authentication enabled
- Bind to localhost only (127.0.0.1)
- Protected mode enabled
- No external connections allowed by default

## Docker Alternative

If you prefer using Docker:

```bash
# Start Redis with Docker
npm run redis:docker:up

# Check Docker logs
npm run redis:docker:logs

# Stop Redis Docker container
npm run redis:docker:down
```

The Docker setup uses the same configuration and data directory.
