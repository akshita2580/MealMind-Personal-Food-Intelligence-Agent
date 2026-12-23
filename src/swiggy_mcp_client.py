"""
Client for calling the official Swiggy Food MCP server.

Uses the stored OAuth access token to call get_addresses and get_food_orders
via the MCP JSON-RPC protocol on https://mcp.swiggy.com/food.
"""

import asyncio
import logging
import os
import time
from functools import wraps
from typing import Any

from .mcp_transport import mcp_call, extract_mcp_result

logger = logging.getLogger(__name__)

SWIGGY_FOOD_MCP_URL = os.getenv("SWIGGY_FOOD_MCP_URL", "https://mcp.swiggy.com/food")

# In-memory cache for MCP responses to reduce rate limiting
# Format: {cache_key: (timestamp, data)}
_MCP_CACHE: dict[str, tuple[float, Any]] = {}
_MCP_CACHE_TTL = 30.0  # seconds
_MCP_CACHE_LOCKS: dict[str, asyncio.Lock] = {}


def _cache_key(func_name: str, *args, **kwargs) -> str:
    """Generate a cache key from function name and arguments."""
    # Include access_token in key to separate users
    key_parts = (
        [func_name] + [str(a) for a in args] + [f"{k}={v}" for k, v in sorted(kwargs.items())]
    )
    return "|".join(key_parts)


def _get_cache(key: str) -> Any | None:
    """Get cached value if not expired."""
    if key in _MCP_CACHE:
        timestamp, data = _MCP_CACHE[key]
        if time.time() - timestamp < _MCP_CACHE_TTL:
            logger.debug("MCP cache hit: %s", key)
            return data
        else:
            # Expired - remove
            del _MCP_CACHE[key]
    return None


def _set_cache(key: str, data: Any) -> None:
    """Set cache value with current timestamp."""
    _MCP_CACHE[key] = (time.time(), data)
    logger.debug("MCP cache set: %s", key)


def _get_lock(key: str) -> asyncio.Lock:
    """Get or create a lock for a cache key."""
    if key not in _MCP_CACHE_LOCKS:
        _MCP_CACHE_LOCKS[key] = asyncio.Lock()
    return _MCP_CACHE_LOCKS[key]


def clear_mcp_cache() -> None:
    """Clear the MCP response cache. Useful for testing."""
    _MCP_CACHE.clear()
    _MCP_CACHE_LOCKS.clear()
    logger.debug("MCP cache cleared")


def mcp_cache(ttl: float | None = None):
    """Decorator to cache MCP read operations."""

    def decorator(func):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            # Only cache read operations (not mutations)
            cache_ttl = ttl or _MCP_CACHE_TTL
            key = _cache_key(func.__name__, *args, **kwargs)

            # Check cache first
            cached = _get_cache(key)
            if cached is not None:
                return cached

            # Use lock to prevent duplicate calls for same key
            lock = _get_lock(key)
            async with lock:
                # Double-check after acquiring lock
                cached = _get_cache(key)
                if cached is not None:
                    return cached

                # Call the actual function
                result = await func(*args, **kwargs)

                # Cache the result
                _set_cache(key, result)
                return result

        return wrapper

    return decorator


async def _mcp_call(access_token: str, tool_name: str, arguments: dict[str, Any]) -> dict:
    return await mcp_call(access_token, SWIGGY_FOOD_MCP_URL, tool_name, arguments)


def _extract_result(response: dict, tool_name: str) -> Any:
    return extract_mcp_result(response, tool_name)


@mcp_cache(ttl=60.0)  # Cache addresses for 60 seconds
async def get_addresses(access_token: str) -> list[dict]:
    """
    Call get_addresses on the Swiggy Food MCP to retrieve the user's
    saved delivery addresses. Returns a list of address dicts.
    """
    resp = await _mcp_call(access_token, "get_addresses", {})
    data = _extract_result(resp, "get_addresses")

    logger.info("get_addresses diagnostic: HTTP status=200, success=True")

    if isinstance(data, dict):
        logger.info("get_addresses diagnostic: response_keys=%s", list(data.keys()))
    else:
        logger.info("get_addresses diagnostic: response is type %s", type(data))

    addresses = []
    if isinstance(data, list):
        addresses = data
    elif isinstance(data, dict) and "addresses" in data:
        addresses = data["addresses"]
    elif isinstance(data, dict) and "id" in data:
        addresses = [data]

    logger.info("get_addresses diagnostic: address_count=%d", len(addresses))
    return addresses


@mcp_cache(ttl=60.0)  # Cache orders for 60 seconds
async def get_food_orders(access_token: str, address_id: str) -> list[dict]:
    """
    Call get_food_orders on the Swiggy Food MCP to retrieve the user's
    order history. Returns a list of order dicts.
    """
    logger.info(
        "get_food_orders diagnostic: calling with addressId=%s, activeOnly unset", address_id
    )
    resp = await _mcp_call(
        access_token,
        "get_food_orders",
        {"addressId": address_id},
    )
    data = _extract_result(resp, "get_food_orders")

    if isinstance(data, dict):
        logger.info("get_food_orders diagnostic: response_keys=%s", list(data.keys()))
    else:
        logger.info("get_food_orders diagnostic: response is type %s", type(data))

    # MCP servers may wrap the order list in different envelopes. Walk the
    # known wrappers rather than treating a successful but nested response as
    # an empty history.
    orders = data if isinstance(data, list) else []
    candidate = data
    for _ in range(4):
        if orders:
            break
        if not isinstance(candidate, dict):
            break
        found = False
        for key in ("orders", "data", "result", "orderHistory", "history"):
            nested = candidate.get(key)
            if isinstance(nested, list):
                orders = nested
                found = True
                break
            if isinstance(nested, dict):
                candidate = nested
                found = True
                break
        if not found:
            break

    if not isinstance(orders, list):
        orders = []
    orders = [order for order in orders if isinstance(order, dict)]

    logger.info("get_food_orders diagnostic: order_count=%d", len(orders))
    return orders


@mcp_cache(ttl=30.0)  # Cache restaurant search for 30 seconds
async def search_restaurants(access_token: str, address_id: str, query: str) -> dict:
    resp = await _mcp_call(
        access_token, "search_restaurants", {"addressId": address_id, "query": query}
    )
    return _extract_result(resp, "search_restaurants")


@mcp_cache(ttl=30.0)  # Cache menu search for 30 seconds
async def search_menu(
    access_token: str,
    address_id: str,
    query: str,
    restaurant_id: str = "",
    offset: int = 0,
) -> dict:
    payload = {"addressId": address_id, "query": query}
    if restaurant_id:
        payload["restaurantIdOfAddedItem"] = restaurant_id
    if offset > 0:
        payload["offset"] = offset
    resp = await _mcp_call(access_token, "search_menu", payload)
    return _extract_result(resp, "search_menu")


@mcp_cache(ttl=60.0)  # Cache restaurant menu for 60 seconds
async def get_restaurant_menu(
    access_token: str,
    address_id: str,
    restaurant_id: str,
    page: int = 1,
    page_size: int = 5,
) -> dict:
    """Get one page of a restaurant menu using Swiggy's pagination schema."""
    if not address_id or not restaurant_id:
        raise ValueError("address_id and restaurant_id are required to fetch a menu")
    if page < 1 or page_size < 1 or page_size > 8:
        raise ValueError("page must be positive and page_size must be between 1 and 8")

    arguments = {"addressId": str(address_id), "restaurantId": str(restaurant_id)}
    if page != 1 or page_size != 5:
        arguments.update({"page": page, "pageSize": page_size})
    resp = await _mcp_call(access_token, "get_restaurant_menu", arguments)
    return _extract_result(resp, "get_restaurant_menu")


def _clean_cart_item(item: dict, id_as_int: bool = False, include_aliases: bool = False) -> dict:
    item_id = (
        item.get("menu_item_id")
        or item.get("menuItemId")
        or item.get("id")
        or item.get("itemId")
        or item.get("item_id")
        or item.get("restaurantMenuItemId")
    )
    if not item_id:
        return {}

    qty = int(item.get("quantity", 1))
    formatted_id = int(item_id) if (id_as_int and str(item_id).isdigit()) else str(item_id)

    cleaned = {
        "menu_item_id": formatted_id,
        "quantity": qty,
    }

    if include_aliases:
        cleaned["itemId"] = str(item_id)
        cleaned["item_id"] = str(item_id)
        cleaned["id"] = str(item_id)

    # Customizations conforming to Swiggy MCP schema
    if item.get("variants") and isinstance(item["variants"], list):
        cleaned["variants"] = item["variants"]
    elif item.get("variantsV2") and isinstance(item["variantsV2"], list):
        cleaned["variantsV2"] = item["variantsV2"]
    if item.get("addons") and isinstance(item["addons"], list):
        cleaned["addons"] = item["addons"]

    return cleaned


async def _check_item_availability(access_token: str, address_id: str, menu_item_id: str) -> dict:
    """Check if a menu item is still available by fetching the cart."""
    cart = await get_food_cart(access_token, address_id)
    items = cart.get("items", []) if isinstance(cart, dict) else []
    for item in items:
        item_id = str(item.get("menu_item_id") or item.get("menuItemId") or item.get("id") or "")
        if item_id == str(menu_item_id):
            return {
                "available": True,
                "valid_addons": item.get("valid_addons", []),
                "availability_status": item.get("availabilityStatus", "UNKNOWN"),
                "quantity": item.get("quantity", 0),
            }
    return {
        "available": False,
        "valid_addons": [],
        "availability_status": "NOT_IN_CART",
        "quantity": 0,
    }


async def update_food_cart_with_validation(
    access_token: str, restaurant_id: str, cart_items: list, address_id: str
) -> dict:
    """
    Update food cart after validating item availability.
    Checks if items are still in cart and available before updating.
    """
    for item in cart_items:
        if not isinstance(item, dict):
            continue
        menu_item_id = (
            item.get("menu_item_id")
            or item.get("menuItemId")
            or item.get("id")
            or item.get("itemId")
        )
        if menu_item_id:
            availability = await _check_item_availability(
                access_token, address_id, str(menu_item_id)
            )
            if not availability["available"]:
                raise RuntimeError(
                    f"Item {menu_item_id} is no longer available (status: {availability['availability_status']}). "
                    "Please refresh the menu and try again."
                )
            if availability["availability_status"] != "AVAILABLE":
                raise RuntimeError(
                    f"Item {menu_item_id} is currently {availability['availability_status'].lower()}. "
                    "Please choose a different item or variant."
                )

    cleaned = [_clean_cart_item(i) for i in cart_items if isinstance(i, dict)]
    cleaned = [i for i in cleaned if i]
    resp = await _mcp_call(
        access_token,
        "update_food_cart",
        {
            "restaurantId": str(restaurant_id),
            "cartItems": cleaned,
            "addressId": str(address_id),
            "cutleryOptIn": False,
        },
    )
    return _extract_result(resp, "update_food_cart")


async def update_food_cart(
    access_token: str, restaurant_id: str, cart_items: list, address_id: str
) -> dict:
    """
    Standard official schema for Swiggy Food MCP update_food_cart.
    Requires menu_item_id (string) and quantity (number).
    """
    cleaned = [_clean_cart_item(i) for i in cart_items if isinstance(i, dict)]
    cleaned = [i for i in cleaned if i]
    resp = await _mcp_call(
        access_token,
        "update_food_cart",
        {
            "restaurantId": str(restaurant_id),
            "cartItems": cleaned,
            "addressId": str(address_id),
            "cutleryOptIn": False,
        },
    )
    return _extract_result(resp, "update_food_cart")


async def update_food_cart_int_id(
    access_token: str, restaurant_id: str, cart_items: list, address_id: str
) -> dict:
    """Fallback schema with integer menu_item_id if ID is all digits."""
    cleaned = [_clean_cart_item(i, id_as_int=True) for i in cart_items if isinstance(i, dict)]
    cleaned = [i for i in cleaned if i]
    resp = await _mcp_call(
        access_token,
        "update_food_cart",
        {
            "restaurantId": str(restaurant_id),
            "cartItems": cleaned,
            "addressId": str(address_id),
            "cutleryOptIn": False,
        },
    )
    return _extract_result(resp, "update_food_cart")


async def update_food_cart_compat(
    access_token: str, restaurant_id: str, cart_items: list, address_id: str
) -> dict:
    """Compatibility schema with itemId and menu_item_id aliases."""
    cleaned = [_clean_cart_item(i, include_aliases=True) for i in cart_items if isinstance(i, dict)]
    cleaned = [i for i in cleaned if i]
    resp = await _mcp_call(
        access_token,
        "update_food_cart",
        {
            "restaurantId": str(restaurant_id),
            "cartItems": cleaned,
            "addressId": str(address_id),
            "cutleryOptIn": False,
        },
    )
    return _extract_result(resp, "update_food_cart")


@mcp_cache(ttl=15.0)  # Cache cart for 15 seconds (shorter since it changes more often)
async def get_food_cart(access_token: str, address_id: str) -> dict:
    resp = await _mcp_call(access_token, "get_food_cart", {"addressId": address_id})
    return _extract_result(resp, "get_food_cart")


async def flush_food_cart(access_token: str) -> dict:
    resp = await _mcp_call(access_token, "flush_food_cart", {})
    return _extract_result(resp, "flush_food_cart")


async def get_payment_options(access_token: str, address_id: str) -> dict:
    resp = await _mcp_call(access_token, "get_payment_options", {"addressId": address_id})
    return _extract_result(resp, "get_payment_options")


async def place_food_order(
    access_token: str, address_id: str, payment_method: str = "Cash"
) -> dict:
    resp = await _mcp_call(
        access_token, "place_food_order", {"addressId": address_id, "paymentMethod": payment_method}
    )
    return _extract_result(resp, "place_food_order")


async def check_payment_status(
    access_token: str, paas_id: str, order_id: str, address_id: str
) -> dict:
    resp = await _mcp_call(
        access_token,
        "check_payment_status",
        {"paasId": paas_id, "orderId": order_id, "addressId": address_id},
    )
    return _extract_result(resp, "check_payment_status")


async def confirm_order(
    access_token: str, order_id: str, address_id: str, lat: float, lng: float
) -> dict:
    resp = await _mcp_call(
        access_token,
        "confirm_order",
        {"orderId": order_id, "addressId": address_id, "lat": lat, "lng": lng},
    )
    return _extract_result(resp, "confirm_order")


async def get_food_order_details(access_token: str, order_id: str) -> dict:
    resp = await _mcp_call(access_token, "get_food_order_details", {"orderId": order_id})
    return _extract_result(resp, "get_food_order_details")


async def track_food_order(access_token: str, order_id: str) -> dict:
    resp = await _mcp_call(access_token, "track_food_order", {"orderId": order_id})
    return _extract_result(resp, "track_food_order")


async def get_food_delivery_status(access_token: str, order_id: str) -> dict:
    resp = await _mcp_call(access_token, "get_food_delivery_status", {"orderId": order_id})
    return _extract_result(resp, "get_food_delivery_status")


async def fetch_food_coupons(access_token: str, restaurant_id: str, address_id: str) -> dict:
    resp = await _mcp_call(
        access_token, "fetch_food_coupons", {"restaurantId": restaurant_id, "addressId": address_id}
    )
    return _extract_result(resp, "fetch_food_coupons")


async def apply_food_coupon(
    access_token: str, coupon_code: str, address_id: str, cart_id: str
) -> dict:
    resp = await _mcp_call(
        access_token,
        "apply_food_coupon",
        {"couponCode": coupon_code, "addressId": address_id, "cartId": cart_id},
    )
    return _extract_result(resp, "apply_food_coupon")
