import asyncio
import logging
import json
from typing import Any
import httpx
from urllib.parse import urlparse

logger = logging.getLogger(__name__)

# Number of times to retry on transient network errors (e.g. DNS blips on Windows)
_MCP_MAX_RETRIES = 3
# Base delay in seconds; doubles each retry (0.5 -> 1 -> 2)
_MCP_RETRY_BASE_DELAY = 0.5

# Rate limit retry settings
_MCP_MAX_RATE_LIMIT_RETRIES = 5
_MCP_RATE_LIMIT_BASE_DELAY = 2.0


async def mcp_call(access_token: str, base_url: str, tool_name: str, arguments: dict[str, Any]) -> dict:
    """
    Make a JSON-RPC 2.0 tools/call request to an MCP server.

    Returns the parsed JSON response body.
    Raises RuntimeError on HTTP or protocol errors.

    Transient network errors (DNS failures, connection resets) are retried up to
    _MCP_MAX_RETRIES times with exponential backoff before raising.
    """
    payload = {
        "jsonrpc": "2.0",
        "id": 1,
        "method": "tools/call",
        "params": {
            "name": tool_name,
            "arguments": arguments,
        },
    }

    headers = {
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
    }

    parsed_url = urlparse(base_url)
    logger.info(
        "MCP Request Diagnostics\nMCP hostname: %s\nMCP path: %s\nHTTP method: POST\nAuthorization header present: %s\ntoken_length: %s\nMCP tool: %s",
        parsed_url.hostname,
        parsed_url.path,
        str(bool(access_token)).lower(),
        len(access_token) if access_token else 0,
        tool_name,
    )

    last_exc: Exception | None = None
    network_attempt = 0
    rate_limit_attempt = 0

    while True:
        try:
            async with httpx.AsyncClient() as client:
                # Increased timeouts for slow network conditions
                req_timeout = httpx.Timeout(30.0, read=60.0, connect=10.0)

                response = await asyncio.wait_for(
                    client.post(base_url, json=payload, headers=headers, timeout=req_timeout),
                    timeout=90.0,
                )

                if response.status_code == 401:
                    raise RuntimeError(f"Swiggy MCP {tool_name} error: Authentication expired. Please reconnect.")
                elif response.status_code == 403:
                    raise RuntimeError(f"Swiggy MCP {tool_name} error: Permission/scope issue.")
                elif response.status_code == 406:
                    raise RuntimeError(f"Swiggy MCP {tool_name} error: Protocol/request format issue.")
                elif response.status_code == 429:
                    # Rate limited - retry with exponential backoff
                    retry_after = response.headers.get("Retry-After")
                    if retry_after and retry_after.isdigit():
                        delay = min(int(retry_after), 60)  # Cap at 60 seconds
                    else:
                        delay = _MCP_RATE_LIMIT_BASE_DELAY * (2 ** rate_limit_attempt)
                        delay = min(delay, 30)  # Cap at 30 seconds
                    if rate_limit_attempt < _MCP_MAX_RATE_LIMIT_RETRIES:
                        logger.warning(
                            "Swiggy MCP %s rate limited (attempt %d/%d), retrying in %.1fs",
                            tool_name,
                            rate_limit_attempt + 1,
                            _MCP_MAX_RATE_LIMIT_RETRIES,
                            delay,
                        )
                        rate_limit_attempt += 1
                        await asyncio.sleep(delay)
                        continue
                    error_body = response.text[:500]
                    raise RuntimeError(f"Swiggy MCP {tool_name} error: HTTP 429: {error_body or 'empty response body'} (rate limit exceeded after retries)")
                elif response.status_code >= 500:
                    error_body = response.text[:500]
                    raise RuntimeError(f"Swiggy MCP {tool_name} error: HTTP {response.status_code}: {error_body or 'empty response body'}")

                response.raise_for_status()

                data = _decode_mcp_response(response, tool_name)

                if not isinstance(data, dict):
                    raise RuntimeError(f"Swiggy MCP {tool_name} error: Invalid JSON-RPC response.")

                if "error" in data:
                    msg = data["error"].get("message", str(data["error"]))
                    raise RuntimeError(f"Swiggy MCP {tool_name} error: {msg}")

                result = data.get("result")
                if isinstance(result, dict) and result.get("isError"):
                    content = result.get("content", [])
                    details = " ".join(
                        item.get("text", "") for item in content
                        if isinstance(item, dict) and item.get("type") == "text"
                    ).strip()
                    # For cart/order tools, callers need to inspect the error text
                    # and try alternative schemas, so return it rather than raising.
                    # Inject a normalised "errorMessage" key the caller can check.
                    logger.warning(
                        "Swiggy MCP %s isError=true: %s", tool_name, details or "Tool execution failed."
                    )
                    data["_tool_error"] = details or "Tool execution failed."
                    return data

                return data

        except asyncio.TimeoutError as exc:
            # Timeouts are already slow -- don't retry, surface immediately
            logger.error("Swiggy MCP %s overall timeout: %s", tool_name, exc)
            raise RuntimeError(f"Swiggy MCP {tool_name} error: [Timeout] Request exceeded maximum time limit.") from exc

        except httpx.TimeoutException as exc:
            logger.error("Swiggy MCP %s network timeout: %s", tool_name, exc)
            raise RuntimeError(f"Swiggy MCP {tool_name} error: Network timeout.") from exc

        except httpx.HTTPStatusError as exc:
            # Handle 429 in case it wasn't caught above
            if exc.response.status_code == 429:
                retry_after = exc.response.headers.get("Retry-After")
                if retry_after and retry_after.isdigit():
                    delay = min(int(retry_after), 60)
                else:
                    delay = _MCP_RATE_LIMIT_BASE_DELAY * (2 ** rate_limit_attempt)
                    delay = min(delay, 30)
                if rate_limit_attempt < _MCP_MAX_RATE_LIMIT_RETRIES:
                    logger.warning(
                        "Swiggy MCP %s rate limited (attempt %d/%d), retrying in %.1fs",
                        tool_name,
                        rate_limit_attempt + 1,
                        _MCP_MAX_RATE_LIMIT_RETRIES,
                        delay,
                    )
                    rate_limit_attempt += 1
                    await asyncio.sleep(delay)
                    continue
            response_body = exc.response.text[:1000]
            logger.error(
                "Swiggy MCP %s HTTP error: status=%s body=%r",
                tool_name,
                exc.response.status_code,
                response_body,
            )
            raise RuntimeError(
                f"Swiggy MCP {tool_name} error: HTTP {exc.response.status_code}: {response_body or 'empty response body'}"
            ) from exc

        except RuntimeError:
            # Auth/permission/protocol errors -- don't retry
            raise

        except httpx.RequestError as exc:
            # Covers DNS failures (getaddrinfo), connection errors, etc.
            network_attempt += 1
            delay = _MCP_RETRY_BASE_DELAY * (2 ** (network_attempt - 1))
            if network_attempt < _MCP_MAX_RETRIES:
                logger.warning(
                    "Swiggy MCP %s transient network error (attempt %d/%d), retrying in %.1fs: %s",
                    tool_name,
                    network_attempt,
                    _MCP_MAX_RETRIES,
                    delay,
                    exc,
                )
                await asyncio.sleep(delay)
                last_exc = exc
            else:
                logger.error("Swiggy MCP %s network error after %d attempts: %s", tool_name, _MCP_MAX_RETRIES, exc)
                raise RuntimeError(f"Swiggy MCP {tool_name} error: Network error {exc}") from exc


def _decode_mcp_response(response: httpx.Response, tool_name: str) -> dict[str, Any]:
    """Decode both JSON MCP responses and legacy/server-sent event responses."""
    content_type = response.headers.get("content-type", "").lower()
    if "text/event-stream" not in content_type:
        try:
            return response.json()
        except ValueError as exc:
            raise RuntimeError(f"Swiggy MCP {tool_name} error: Server returned invalid JSON.") from exc

    # MCP servers may return one or more SSE events. The JSON-RPC result is
    # carried in each event's data field; ignore comments and empty events.
    events: list[dict[str, Any]] = []
    data_lines: list[str] = []
    for line in response.text.splitlines() + [""]:
        if not line.strip():
            if data_lines:
                try:
                    event = json.loads("\n".join(data_lines))
                    if isinstance(event, dict):
                        events.append(event)
                except json.JSONDecodeError:
                    logger.warning("Swiggy MCP %s returned a malformed SSE event", tool_name)
                data_lines = []
            continue
        if line.startswith(":"):
            continue
        field, separator, value = line.partition(":")
        if separator and field == "data":
            # Handle multi-line data values (value may start with space)
            data_lines.append(value[1:] if value.startswith(" ") else value)
        elif separator and field == "event":
            # Track event type if needed
            pass

    if not events:
        # Try to parse the entire response as a single JSON object
        # This handles cases where SSE is not properly formatted
        try:
            return json.loads(response.text)
        except json.JSONDecodeError:
            raise RuntimeError(f"Swiggy MCP {tool_name} error: Event stream contained no JSON-RPC response.")
    return next((event for event in events if "result" in event or "error" in event), events[-1])

def extract_mcp_result(response: dict, tool_name: str) -> Any:
    """Extract the result from a JSON-RPC response, handling MCP content format."""
    result = response.get("result", {})

    # Propagate the normalised tool error injected by mcp_call for isError responses.
    tool_error = response.get("_tool_error")

    if "structuredContent" in result:
        extracted = result["structuredContent"]
    elif "data" in result:
        extracted = result["data"]
    else:
        content = result.get("content", [])
        extracted = None
        if content and isinstance(content, list):
            for item in content:
                if item.get("type") == "text":
                    import json
                    try:
                        parsed = json.loads(item["text"])
                        if isinstance(parsed, dict) and "data" in parsed:
                            extracted = parsed["data"]
                        else:
                            extracted = parsed
                    except (json.JSONDecodeError, KeyError):
                        extracted = item.get("text", "")
                    break
        if extracted is None:
            extracted = result

    # Re-attach the tool error so callers (e.g. _update_food_cart_and_confirm)
    # can detect isError=true without the exception being raised.
    if tool_error and isinstance(extracted, dict):
        extracted = {**extracted, "_tool_error": tool_error}
    elif tool_error:
        # Wrap non-dict extracted values in a minimal error envelope.
        extracted = {"_tool_error": tool_error, "raw": extracted}

    return extracted
