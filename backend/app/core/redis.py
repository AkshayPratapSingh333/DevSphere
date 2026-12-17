"""Redis client for caching and lightweight job queuing."""

import redis

from app.core.config import settings

# Synchronous Redis client (decode_responses -> str in, str out)
redis_client = redis.from_url(settings.REDIS_URL, decode_responses=True)


def get_redis():
    """FastAPI dependency: returns the shared Redis client."""
    return redis_client