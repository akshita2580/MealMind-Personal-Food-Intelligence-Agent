"""
Application entry-point for the Swiggy MCP server (Python edition).

Usage
-----
    # Run the FastAPI HTTP server (includes MCP over SSE at /mcp):
    python -m src.main

    # Run the MCP server over stdio (for Claude Desktop / Cursor):
    python -m src.main --stdio

    # Or via uvicorn directly:
    uvicorn src.main:app --host 0.0.0.0 --port 8000 --reload
"""

from __future__ import annotations

import argparse
import logging
import os
import sys
from contextlib import asynccontextmanager
from typing import AsyncGenerator

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

from .api import router as api_router
from .api_web import router as api_web_router
from .database import create_db_and_tables
from .error_handlers import register_error_handlers
from .mcp_server import mcp
from fastapi.middleware.cors import CORSMiddleware

# ---------------------------------------------------------------------------
# Load environment variables from .env file (requirement 13.3)
# ---------------------------------------------------------------------------
try:
    load_dotenv()
except Exception:
    # .env file is optional - continue without it
    pass

# ---------------------------------------------------------------------------
# Environment validation
# ---------------------------------------------------------------------------
def validate_environment() -> None:
    """Validate required environment variables on startup."""
    env = os.getenv("ENVIRONMENT", "development").lower()
    
    # Check ENCRYPTION_KEY in production
    if env in ("production", "prod"):
        if not os.getenv("ENCRYPTION_KEY"):
            raise RuntimeError("FATAL: ENCRYPTION_KEY must be set in production environment")
    
    # Validate DATABASE_URL format
    db_url = os.getenv("DATABASE_URL", "data/swiggy.db")
    if "://" in db_url and not db_url.startswith(("sqlite://", "postgresql://", "postgres://", "postgresql+psycopg://")):
        logging.warning(f"Unusual DATABASE_URL scheme: {db_url.split('://')[0]}")
    
    logging.info(f"Environment validation passed (env={env})")

validate_environment()

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    stream=sys.stderr,
)


# ---------------------------------------------------------------------------
# FastAPI application
# ---------------------------------------------------------------------------

@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Lifecycle hook for FastAPI."""
    # Ensure database and tables exist before handling requests
    create_db_and_tables()
    
    # Clean up expired sessions periodically
    try:
        from .database import get_session
        from .api_web import cleanup_expired_sessions
        with get_session() as db:
            cleaned = await cleanup_expired_sessions(db)
            if cleaned > 0:
                logging.info(f"Cleaned up {cleaned} expired web sessions on startup")
    except Exception as e:
        logging.warning(f"Failed to clean up expired sessions on startup: {e}")
    
    # Start Swiggy auto-sync scheduler
    try:
        from .services.scheduler import start_scheduler
        start_scheduler()
        logging.info("Swiggy auto-sync scheduler started")
    except Exception as e:
        logging.warning(f"Failed to start Swiggy auto-sync scheduler: {e}")
    
    yield
    
    # Shutdown scheduler on app exit
    try:
        from .services.scheduler import stop_scheduler
        stop_scheduler()
        logging.info("Swiggy auto-sync scheduler stopped")
    except Exception as e:
        logging.warning(f"Failed to stop Swiggy auto-sync scheduler: {e}")


app = FastAPI(
    title="Swiggy Orders API",
    description=(
        "REST + MCP server for querying your Swiggy food-delivery history. "
        "Sync orders, get analytics, search by restaurant / cuisine / location."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# Add CORS middleware for frontend
frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173")
cors_origins = [
    frontend_url,
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
# Remove duplicates while preserving order
cors_origins = list(dict.fromkeys(cors_origins))

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Add rate limiting
limiter = Limiter(key_func=get_remote_address, default_limits=["100/minute"])
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# Register custom error handlers (requirement 8.8, 10.6, 12.4, 12.6)
register_error_handlers(app)

# Mount the REST API routers
app.include_router(api_router)
app.include_router(api_web_router)

# Mount FastMCP as a sub-application (serves MCP over SSE at /mcp)
app.mount("/mcp", mcp.http_app())


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def _cli() -> None:
    """CLI entry point for the Swiggy MCP server."""
    parser = argparse.ArgumentParser(description="Swiggy MCP Server (Python)")
    parser.add_argument(
        "--stdio",
        action="store_true",
        help="Run the MCP server over stdio instead of HTTP (for Claude Desktop).",
    )
    parser.add_argument("--host", default="0.0.0.0", help="HTTP host (default 0.0.0.0)")
    parser.add_argument(
        "--port",
        type=int,
        default=int(os.getenv("PORT", "8000")),
        help="HTTP port (default from PORT env var or 8000)"
    )
    args = parser.parse_args()

    if args.stdio:
        # Before entering stdio mode, ensure DB is ready
        create_db_and_tables()
        # Run MCP over stdio — blocks until the client disconnects
        mcp.run(transport="stdio")
    else:
        import uvicorn
        
        # We pass the app object directly to uvicorn to avoid import string
        # resolution issues when installed via pip.
        uvicorn.run(
            app,
            host=args.host,
            port=args.port,
            log_level="info",
        )


if __name__ == "__main__":
    _cli()
